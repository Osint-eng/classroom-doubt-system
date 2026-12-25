from functools import wraps
from flask import request, jsonify, current_app
import jwt
from bson import ObjectId
from config import Config
from extensions import mongo


def token_required(f):
    """Decorator to protect routes that require authentication"""
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None

        auth_header = request.headers.get('Authorization', '')
        if auth_header.startswith('Bearer '):
            token = auth_header[7:].strip()

        if not token:
            return jsonify({'message': 'Token is missing!'}), 401

        try:
            secret = current_app.config.get('JWT_SECRET', Config.JWT_SECRET)
            data = jwt.decode(token, secret, algorithms=['HS256'])
            user_id = data.get('user_id')
            if not user_id or not ObjectId.is_valid(user_id):
                return jsonify({'message': 'Invalid token!'}), 401

            user = mongo.db.users.find_one({'_id': ObjectId(user_id)})
            if not user:
                return jsonify({'message': 'User not found!'}), 401

            request.user = user
            request.user_id = str(user['_id'])

        except jwt.ExpiredSignatureError:
            return jsonify({'message': 'Token has expired!'}), 401
        except jwt.InvalidTokenError:
            return jsonify({'message': 'Invalid token!'}), 401

        return f(*args, **kwargs)

    return decorated


def role_required(allowed_roles):
    """Decorator to check user role"""
    def decorator(f):
        @wraps(f)
        def decorated(*args, **kwargs):
            if not hasattr(request, 'user'):
                return jsonify({'message': 'Authentication required!'}), 401

            if request.user.get('role') not in allowed_roles:
                roles = ', '.join(allowed_roles)
                return jsonify({'message': f'Access denied. {roles} only!'}), 403

            return f(*args, **kwargs)
        return decorated
    return decorator
