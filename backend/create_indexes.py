"""Create recommended MongoDB indexes for Classroom Doubts.

Run once against your database:
    cd backend
    python create_indexes.py
"""

from pymongo import MongoClient, DESCENDING, ASCENDING
from config import Config


def create_indexes():
    client = MongoClient(Config.MONGO_URI)
    db = client.get_default_database(default='classroom_doubt')

    users_email = db.users.create_index([('email', ASCENDING)], unique=True, name='uniq_users_email')
    questions_created = db.questions.create_index([('createdAt', DESCENDING)], name='idx_questions_created_at')
    answers_question = db.answers.create_index([('questionId', ASCENDING)], name='idx_answers_question_id')

    print('Indexes ensured:')
    print(f'  - users: {users_email} (unique)')
    print(f'  - questions: {questions_created}')
    print(f'  - answers: {answers_question}')


if __name__ == '__main__':
    create_indexes()
