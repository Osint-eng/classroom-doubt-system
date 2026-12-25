from datetime import datetime
from bson import ObjectId


class AnswerModel:
    def __init__(self, mongo):
        self.collection = mongo.db.answers
        self.mongo = mongo

    def create_answer(self, question_id, author_id, content):
        """Create a new answer"""
        answer = {
            'questionId': ObjectId(str(question_id)),
            'author': ObjectId(str(author_id)),
            'content': content.strip(),
            'votes': 0,
            'voters': [],  # List of {user_id, vote_type}
            'createdAt': datetime.utcnow()
        }

        result = self.collection.insert_one(answer)
        return self.find_by_id(result.inserted_id)

    def find_by_id(self, answer_id):
        """Find answer by ID"""
        if not ObjectId.is_valid(str(answer_id)):
            return None

        answer = self.collection.aggregate([
            {'$match': {'_id': ObjectId(str(answer_id))}},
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

        result = list(answer)
        return result[0] if result else None

    def get_answers_by_question(self, question_id):
        """Get all answers for a question"""
        if not ObjectId.is_valid(str(question_id)):
            return []

        answers = self.collection.aggregate([
            {'$match': {'questionId': ObjectId(str(question_id))}},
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
            }},
            {'$sort': {'votes': -1, 'createdAt': 1}}
        ])

        return list(answers)

    def vote_answer(self, answer_id, user_id, vote_type):
        """Vote on an answer (upvote/downvote). Returns (updated_answer, rep_delta)."""
        if not ObjectId.is_valid(str(answer_id)):
            return None, 0

        answer = self.collection.find_one({'_id': ObjectId(str(answer_id))})
        if not answer:
            return None, 0

        existing_vote = None
        for voter in answer.get('voters', []):
            if voter.get('user_id') == str(user_id):
                existing_vote = voter
                break

        vote_value = 1 if vote_type == 'up' else -1
        rep_delta = 10 if vote_type == 'up' else -5

        if existing_vote:
            old_value = 1 if existing_vote.get('vote_type') == 'up' else -1
            old_rep = 10 if existing_vote.get('vote_type') == 'up' else -5
            rep_delta -= old_rep

            self.collection.update_one(
                {'_id': ObjectId(str(answer_id))},
                {
                    '$inc': {'votes': -old_value},
                    '$pull': {'voters': {'user_id': str(user_id)}}
                }
            )

        self.collection.update_one(
            {'_id': ObjectId(str(answer_id))},
            {
                '$inc': {'votes': vote_value},
                '$push': {'voters': {'user_id': str(user_id), 'vote_type': vote_type}}
            }
        )

        return self.find_by_id(answer_id), rep_delta

    def delete_answers_by_question(self, question_id):
        """Delete all answers for a question"""
        if not ObjectId.is_valid(str(question_id)):
            return
        self.collection.delete_many({'questionId': ObjectId(str(question_id))})
