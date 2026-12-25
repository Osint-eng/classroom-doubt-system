from datetime import datetime, timedelta
from flask import Blueprint, request, jsonify, current_app
import jwt
from config import Config
from middleware.auth import token_required
from models.question import format_iso

auth_bp = Blueprint('auth', __name__)


def _serialize_user(user, include_created_at=False):
    payload = {
        'id': str(user['_id']),
        'name': user['name'],
        'email': user['email'],
        'role': user['role'],
        'reputation': user.get('reputation', 0),
    }
    if include_created_at:
        payload['createdAt'] = format_iso(user.get('createdAt'))
    return payload


def _issue_token(user_id):
    secret = current_app.config.get('JWT_SECRET', Config.JWT_SECRET)
    return jwt.encode(
        {
            'user_id': str(user_id),
            'exp': datetime.utcnow() + timedelta(hours=Config.JWT_EXPIRATION_HOURS),
        },
        secret,
        algorithm='HS256',
    )


def init_auth_routes(mongo):
    from models.user import UserModel
    user_model = UserModel(mongo)

    @auth_bp.route('/register', methods=['POST'])
    def register():
        """Register a new user"""
        data = request.get_json(silent=True) or {}

        for field in ('name', 'email', 'password'):
            value = data.get(field)
            if not isinstance(value, str) or not value.strip():
                return jsonify({'message': f'{field} is required'}), 400

        if len(data['password']) < 6:
            return jsonify({'message': 'password must be at least 6 characters'}), 400

        role = data.get('role', 'student')
        if role not in ('student', 'teacher'):
            return jsonify({'message': 'Role must be student or teacher'}), 400

        user = user_model.create_user(
            name=data['name'],
            email=data['email'],
            password=data['password'],
            role=role,
        )

        if not user:
            return jsonify({'message': 'User already exists'}), 400

        token = _issue_token(user['_id'])
        return jsonify({
            'message': 'User created successfully',
            'token': token,
            'user': _serialize_user(user),
        }), 201

    @auth_bp.route('/login', methods=['POST'])
    def login():
        """Login user"""
        data = request.get_json(silent=True) or {}
        email = data.get('email')
        password = data.get('password')

        if not isinstance(email, str) or not email.strip() or not isinstance(password, str) or not password:
            return jsonify({'message': 'Email and password required'}), 400

        user = user_model.authenticate(email, password)
        if not user:
            return jsonify({'message': 'Invalid credentials'}), 401

        token = _issue_token(user['_id'])
        return jsonify({
            'message': 'Login successful',
            'token': token,
            'user': _serialize_user(user),
        }), 200

    @auth_bp.route('/me', methods=['GET'])
    @token_required
    def get_me():
        """Get current user info"""
        return jsonify(_serialize_user(request.user, include_created_at=True)), 200

    return auth_bp
