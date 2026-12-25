from flask import Blueprint, request, jsonify
from bson import ObjectId
from middleware.auth import token_required
from models.question import format_iso

users_bp = Blueprint('users', __name__)


def init_users_routes(mongo):
    from models.user import UserModel

    user_model = UserModel(mongo)

    @users_bp.route('/profile/<user_id>', methods=['GET'])
    def get_user_profile(user_id):
        """Get user profile with their questions and answers"""
        if not ObjectId.is_valid(user_id):
            return jsonify({'message': 'User not found'}), 404

        user = user_model.find_by_id(user_id)
        if not user:
            return jsonify({'message': 'User not found'}), 404

        questions = list(mongo.db.questions.find({'author': ObjectId(user_id)}))
        serialized_questions = []
        for q in questions:
            accepted = q.get('acceptedAnswer')
            serialized_questions.append({
                '_id': str(q['_id']),
                'title': q.get('title', ''),
                'description': q.get('description', ''),
                'subject': q.get('subject', ''),
                'tags': q.get('tags', []),
                'votes': q.get('votes', 0),
                'acceptedAnswer': str(accepted) if accepted is not None else None,
                'author': str(q['author']),
                'createdAt': format_iso(q.get('createdAt')),
            })

        answers = list(mongo.db.answers.find({'author': ObjectId(user_id)}))
        serialized_answers = []
        for a in answers:
            serialized_answers.append({
                '_id': str(a['_id']),
                'questionId': str(a['questionId']),
                'author': str(a['author']),
                'content': a.get('content', ''),
                'votes': a.get('votes', 0),
                'createdAt': format_iso(a.get('createdAt')),
            })

        return jsonify({
            'user': {
                'id': str(user['_id']),
                'name': user['name'],
                'email': user['email'],
                'role': user['role'],
                'reputation': user.get('reputation', 0),
                'createdAt': format_iso(user.get('createdAt')),
            },
            'questions': serialized_questions,
            'answers': serialized_answers,
        }), 200

    @users_bp.route('/dashboard', methods=['GET'])
    @token_required
    def get_dashboard():
        """Get dashboard data for current user"""
        user_id = request.user_id

        questions = list(mongo.db.questions.find({'author': ObjectId(user_id)}))
        solved_count = sum(1 for q in questions if q.get('acceptedAnswer'))
        answers = list(mongo.db.answers.find({'author': ObjectId(user_id)}))

        dashboard_data = {
            'user': {
                'id': str(request.user['_id']),
                'name': request.user['name'],
                'role': request.user['role'],
                'reputation': request.user.get('reputation', 0),
            },
            'stats': {
                'totalQuestions': len(questions),
                'totalAnswers': len(answers),
                'solvedQuestions': solved_count,
                'reputation': request.user.get('reputation', 0),
            },
            'recentQuestions': [
                {
                    '_id': str(q['_id']),
                    'title': q['title'],
                    'createdAt': format_iso(q.get('createdAt')),
                    'hasAcceptedAnswer': bool(q.get('acceptedAnswer')),
                }
                for q in sorted(questions, key=lambda x: format_iso(x.get('createdAt')) or '', reverse=True)[:5]
            ],
            'recentAnswers': [
                {
                    '_id': str(a['_id']),
                    'content': a.get('content', '')[:100],
                    'createdAt': format_iso(a.get('createdAt')),
                }
                for a in sorted(answers, key=lambda x: format_iso(x.get('createdAt')) or '', reverse=True)[:5]
            ],
        }

        return jsonify(dashboard_data), 200

    return users_bp
