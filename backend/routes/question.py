from flask import Blueprint, request, jsonify
from bson import ObjectId
from middleware.auth import token_required, role_required
from models.question import normalize_tags, format_iso

questions_bp = Blueprint('questions', __name__)


def _serialize_author_info(author_info, fallback_id):
    if not author_info:
        return {
            '_id': str(fallback_id),
            'name': 'Unknown',
            'role': 'student',
            'reputation': 0,
        }
    return {
        '_id': str(author_info['_id']),
        'name': author_info.get('name', 'Unknown'),
        'role': author_info.get('role', 'student'),
        'reputation': author_info.get('reputation', 0),
    }


def serialize_answer_doc(answer):
    result = {
        '_id': str(answer['_id']),
        'questionId': str(answer['questionId']),
        'author': str(answer['author']),
        'content': answer.get('content', ''),
        'votes': answer.get('votes', 0),
        'voters': answer.get('voters', []),
        'createdAt': format_iso(answer.get('createdAt')),
    }
    if 'author_info' in answer:
        result['author_info'] = _serialize_author_info(answer.get('author_info'), answer['author'])
    return result


def serialize_question_doc(q, include_answers=False):
    accepted = q.get('acceptedAnswer')
    result = {
        '_id': str(q['_id']),
        'title': q.get('title', ''),
        'description': q.get('description', ''),
        'subject': q.get('subject', ''),
        'tags': q.get('tags', []),
        'votes': q.get('votes', 0),
        'acceptedAnswer': str(accepted) if accepted is not None else None,
        'author': str(q['author']),
        'author_info': _serialize_author_info(q.get('author_info'), q['author']),
        'createdAt': format_iso(q.get('createdAt')),
    }
    if include_answers:
        raw_answers = q.get('answers', [])
        result['answers'] = [serialize_answer_doc(a) for a in raw_answers]
    return result


def init_questions_routes(mongo):
    from models.question import QuestionModel
    from models.answer import AnswerModel
    question_model = QuestionModel(mongo)
    answer_model = AnswerModel(mongo)

    @questions_bp.route('/', methods=['GET'])
    def get_questions():
        """Get all questions with filters"""
        search = request.args.get('search')
        subject = request.args.get('subject')
        tags = request.args.get('tags')
        sort = request.args.get('sort', 'newest')

        questions = question_model.get_all_questions(
            search=search,
            subject=subject,
            tags=tags,
            sort=sort,
        )

        return jsonify([serialize_question_doc(q, include_answers=True) for q in questions]), 200

    @questions_bp.route('/<question_id>', methods=['GET'])
    def get_question(question_id):
        """Get single question with its answers"""
        if not ObjectId.is_valid(question_id):
            return jsonify({'message': 'Question not found'}), 404

        question = question_model.find_by_id(question_id)
        if not question:
            return jsonify({'message': 'Question not found'}), 404

        answers = answer_model.get_answers_by_question(question_id)

        return jsonify({
            'question': serialize_question_doc(question, include_answers=False),
            'answers': [serialize_answer_doc(a) for a in answers],
        }), 200

    @questions_bp.route('/', methods=['POST'])
    @token_required
    @role_required(['student'])
    def create_question():
        """Create a new question (students only)"""
        data = request.get_json(silent=True) or {}

        for field in ('title', 'description', 'subject'):
            value = data.get(field)
            if not isinstance(value, str) or not value.strip():
                return jsonify({'message': f'{field} is required'}), 400

        question = question_model.create_question(
            title=data['title'],
            description=data['description'],
            tags=data.get('tags', ''),
            subject=data['subject'],
            author_id=request.user_id,
        )

        return jsonify(serialize_question_doc(question, include_answers=False)), 201

    @questions_bp.route('/<question_id>', methods=['PUT'])
    @token_required
    def update_question(question_id):
        """Update question (owner only)"""
        if not ObjectId.is_valid(question_id):
            return jsonify({'message': 'Question not found'}), 404

        question = question_model.find_by_id(question_id)
        if not question:
            return jsonify({'message': 'Question not found'}), 404

        if str(question['author']) != request.user_id:
            return jsonify({'message': 'Not authorized'}), 403

        data = request.get_json(silent=True) or {}
        update_data = {}

        for field in ('title', 'description', 'subject'):
            if field in data:
                if not isinstance(data[field], str) or not data[field].strip():
                    return jsonify({'message': f'{field} cannot be empty'}), 400
                update_data[field] = data[field].strip()

        if 'tags' in data:
            update_data['tags'] = normalize_tags(data['tags'])

        if update_data:
            question_model.update_question(question_id, update_data)

        return jsonify({'message': 'Question updated successfully'}), 200

    @questions_bp.route('/<question_id>', methods=['DELETE'])
    @token_required
    def delete_question(question_id):
        """Delete question (owner only)"""
        if not ObjectId.is_valid(question_id):
            return jsonify({'message': 'Question not found'}), 404

        question = question_model.find_by_id(question_id)
        if not question:
            return jsonify({'message': 'Question not found'}), 404

        if str(question['author']) != request.user_id:
            return jsonify({'message': 'Not authorized'}), 403

        answer_model.delete_answers_by_question(question_id)
        question_model.delete_question(question_id)

        return jsonify({'message': 'Question deleted successfully'}), 200

    return questions_bp
