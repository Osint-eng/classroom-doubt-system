import os
from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS

from config import Config
from extensions import mongo
from routes.auth import init_auth_routes
from routes.question import init_questions_routes
from routes.answer import init_answers_routes
from routes.users import init_users_routes

FRONTEND_BUILD_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), '..', 'frontend', 'build')
)


def create_app():
    app = Flask(__name__, static_folder=None)
    app.url_map.strict_slashes = False

    # Load configuration
    app.config['MONGO_URI'] = os.environ.get('MONGO_URI', Config.MONGO_URI)
    app.config['JWT_SECRET'] = os.environ.get('JWT_SECRET', Config.JWT_SECRET)
    app.config['SECRET_KEY'] = app.config['JWT_SECRET']
    frontend_origin = os.environ.get('FRONTEND_ORIGIN', Config.FRONTEND_ORIGIN)

    # Configure CORS: restrict to FRONTEND_ORIGIN in production (comma-separated supported)
    allowed_origins = [
        origin.strip().rstrip('/')
        for origin in frontend_origin.split(',')
        if origin.strip()
    ]
    if allowed_origins:
        CORS(app, resources={r'/api/*': {'origins': allowed_origins}})
    else:
        CORS(app, resources={r'/api/*': {'origins': '*'}})
    mongo.init_app(app)

    # Register API blueprints inside app context so mongo.db is available during init_*_routes
    with app.app_context():
        app.register_blueprint(init_auth_routes(mongo), url_prefix='/api/auth')
        app.register_blueprint(init_questions_routes(mongo), url_prefix='/api/questions')
        app.register_blueprint(init_answers_routes(mongo), url_prefix='/api/answers')
        app.register_blueprint(init_users_routes(mongo), url_prefix='/api/users')

    @app.route('/api/health', methods=['GET'])
    def health():
        return jsonify({'status': 'ok'}), 200

    # Optional static serving of React production build (API routes always take precedence)
    @app.route('/', defaults={'path': ''})
    @app.route('/<path:path>')
    def serve(path):
        if path == 'api' or path.startswith('api/'):
            return jsonify({'message': 'API endpoint not found'}), 404

        if os.path.isdir(FRONTEND_BUILD_DIR):
            if path:
                requested = os.path.realpath(os.path.join(FRONTEND_BUILD_DIR, path))
                if (
                    requested.startswith(FRONTEND_BUILD_DIR + os.sep)
                    and os.path.isfile(requested)
                ):
                    return send_from_directory(FRONTEND_BUILD_DIR, path)
            index_file = os.path.join(FRONTEND_BUILD_DIR, 'index.html')
            if os.path.isfile(index_file):
                return send_from_directory(FRONTEND_BUILD_DIR, 'index.html')

        if not path:
            return jsonify({'message': 'Classroom Doubts API is running'}), 200
        return jsonify({'message': 'Not found'}), 404

    return app


app = create_app()

if __name__ == '__main__':
    port = int(os.environ.get('PORT', Config.PORT))
    app.run(host='0.0.0.0', port=port)
