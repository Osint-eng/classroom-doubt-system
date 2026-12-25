import re
from datetime import datetime
from bson import ObjectId


def normalize_tags(raw_tags):
    if isinstance(raw_tags, list):
        return [str(t).strip() for t in raw_tags if str(t).strip()]
    if isinstance(raw_tags, str):
        return [t.strip() for t in raw_tags.split(',') if t.strip()]
    return []


def format_iso(value):
    if isinstance(value, datetime):
        return value.isoformat() + 'Z'
    return value


class QuestionModel:
    def __init__(self, mongo):
        self.collection = mongo.db.questions
        self.mongo = mongo

    def create_question(self, title, description, tags, subject, author_id):
        """Create a new question"""
        question = {
            'title': title.strip(),
            'description': description.strip(),
            'tags': normalize_tags(tags),
            'subject': subject.strip(),
            'author': ObjectId(str(author_id)),
            'votes': 0,
            'acceptedAnswer': None,
            'createdAt': datetime.utcnow()
        }

        result = self.collection.insert_one(question)
        return self.find_by_id(result.inserted_id)

    def find_by_id(self, question_id):
        """Find question by ID"""
        if not ObjectId.is_valid(str(question_id)):
            return None

        question = self.collection.aggregate([
            {'$match': {'_id': ObjectId(str(question_id))}},
            {'$lookup': {
                'from': 'users',
                'localField': 'author',
                'foreignField': '_id',
                'as': 'author_info'
            }},
            {'$unwind': {
                'path': '$author_info',
                'preserveNullAndEmptyArrays': True
            }},
            {'$project': {
                'password': 0,
                'author_info.password': 0,
                'author_info.email': 0
            }}
        ])

        result = list(question)
        return result[0] if result else None

    def get_all_questions(self, search=None, subject=None, tags=None, sort='newest'):
        """Get all questions with filters"""
        match_stage = {}

        if search and search.strip():
            escaped = re.escape(search.strip())
            match_stage['$or'] = [
                {'title': {'$regex': escaped, '$options': 'i'}},
                {'description': {'$regex': escaped, '$options': 'i'}}
            ]

        if subject and subject.strip() and subject.strip() != 'All':
            match_stage['subject'] = subject.strip()

        if tags and tags.strip():
            tag_list = [t.strip() for t in tags.split(',') if t.strip()]
            if tag_list:
                match_stage['tags'] = {'$in': tag_list}

        if sort == 'unanswered':
            match_stage['acceptedAnswer'] = None

        pipeline = []
        if match_stage:
            pipeline.append({'$match': match_stage})

        pipeline.extend([
            {'$lookup': {
                'from': 'users',
                'localField': 'author',
                'foreignField': '_id',
                'as': 'author_info'
            }},
            {'$unwind': {
                'path': '$author_info',
                'preserveNullAndEmptyArrays': True
            }},
            {'$lookup': {
                'from': 'answers',
                'localField': '_id',
                'foreignField': 'questionId',
                'as': 'answers'
            }},
            {'$project': {
                'password': 0,
                'author_info.password': 0,
                'author_info.email': 0
            }}
        ])

        if sort == 'mostVotes':
            pipeline.append({'$sort': {'votes': -1, 'createdAt': -1}})
        else:
            pipeline.append({'$sort': {'createdAt': -1}})

        return list(self.collection.aggregate(pipeline))

    def update_question(self, question_id, update_data):
        """Update question"""
        if not ObjectId.is_valid(str(question_id)):
            return
        self.collection.update_one(
            {'_id': ObjectId(str(question_id))},
            {'$set': update_data}
        )

    def delete_question(self, question_id):
        """Delete question"""
        if not ObjectId.is_valid(str(question_id)):
            return
        self.collection.delete_one({'_id': ObjectId(str(question_id))})

    def increment_votes(self, question_id, increment=1):
        """Increment question votes"""
        if not ObjectId.is_valid(str(question_id)):
            return
        self.collection.update_one(
            {'_id': ObjectId(str(question_id))},
            {'$inc': {'votes': increment}}
        )

    def set_accepted_answer(self, question_id, answer_id):
        """Set accepted answer for question"""
        if not ObjectId.is_valid(str(question_id)) or not ObjectId.is_valid(str(answer_id)):
            return
        self.collection.update_one(
            {'_id': ObjectId(str(question_id))},
            {'$set': {'acceptedAnswer': ObjectId(str(answer_id))}}
        )
