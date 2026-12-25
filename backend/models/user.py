from datetime import datetime
from bson import ObjectId
from bcrypt import hashpw, gensalt, checkpw


class UserModel:
    def __init__(self, mongo):
        self.mongo = mongo
        self.collection = mongo.db.users

    def create_user(self, name, email, password, role='student'):
        """Create a new user"""
        normalized_email = email.strip().lower()
        existing = self.collection.find_one({'email': normalized_email})
        if existing:
            return None

        hashed = hashpw(password.encode('utf-8'), gensalt())

        user = {
            'name': name.strip(),
            'email': normalized_email,
            'password': hashed,
            'role': role,
            'reputation': 0,
            'createdAt': datetime.utcnow()
        }

        result = self.collection.insert_one(user)
        user['_id'] = result.inserted_id
        return user

    def authenticate(self, email, password):
        """Authenticate user"""
        normalized_email = email.strip().lower()
        user = self.collection.find_one({'email': normalized_email})
        if not user:
            return None
        stored = user.get('password')
        if isinstance(stored, str):
            stored = stored.encode('utf-8')
        if stored and checkpw(password.encode('utf-8'), stored):
            return user
        return None

    def find_by_id(self, user_id):
        """Find user by ID"""
        if not ObjectId.is_valid(str(user_id)):
            return None
        return self.collection.find_one({'_id': ObjectId(str(user_id))})

    def find_by_email(self, email):
        """Find user by email"""
        return self.collection.find_one({'email': email.strip().lower()})

    def update_reputation(self, user_id, points):
        """Update user reputation"""
        if not ObjectId.is_valid(str(user_id)):
            return
        self.collection.update_one(
            {'_id': ObjectId(str(user_id))},
            {'$inc': {'reputation': points}}
        )

    def get_user_stats(self, user_id):
        """Get user statistics (questions asked, answers given)"""
        if not ObjectId.is_valid(str(user_id)):
            return {'questionsCount': 0, 'answersCount': 0}
        user_id_obj = ObjectId(str(user_id))

        questions_count = self.mongo.db.questions.count_documents({'author': user_id_obj})
        answers_count = self.mongo.db.answers.count_documents({'author': user_id_obj})

        return {
            'questionsCount': questions_count,
            'answersCount': answers_count
        }
