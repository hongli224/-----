from flask import Flask, render_template, request, jsonify, g, make_response, send_file
from werkzeug.utils import secure_filename
import io
from datetime import datetime
import sqlite3
import os
import requests
from tenacity import retry, stop_after_attempt, wait_exponential

app = Flask(__name__)

# SQLite数据库配置
DATABASE = 'daily_news.db'

# DeepSeek配置
DEEPSEEK_API_KEY = "sk-cfb60303d2564bf794e83b0182ca3db7"
DEEPSEEK_API_URL = "https://api.deepseek.com/v1/chat/completions"

class NewsItem:
    def __init__(self, date, title, summary, features=None, url=None, source=None):
        self.date = date
        self.title = title
        self.summary = summary
        self.features = features or ""  # 新增主要功能字段
        self.url = url
        self.source = source or "user"

# 数据库连接辅助函数
def get_db():
    if 'db' not in g:
        g.db = sqlite3.connect(DATABASE)
        g.db.row_factory = sqlite3.Row
    return g.db

def init_db():
    with app.app_context():
        db = get_db()
        db.execute('''
        CREATE TABLE IF NOT EXISTS tags (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        ''')
        db.execute('''
        CREATE TABLE IF NOT EXISTS news_tags (
            news_id INTEGER NOT NULL,
            tag_id INTEGER NOT NULL,
            PRIMARY KEY (news_id, tag_id),
            FOREIGN KEY (news_id) REFERENCES news(id),
            FOREIGN KEY (tag_id) REFERENCES tags(id)
        )
        ''')
        # 确保所有表都存在
        db.execute('''
        CREATE TABLE IF NOT EXISTS news (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT NOT NULL,
            title TEXT NOT NULL,
            summary TEXT NOT NULL,
            features TEXT,
            url TEXT,
            source TEXT DEFAULT 'user',
            is_ai_generated BOOLEAN DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        ''')
        # 修改数据库初始化部分
        db.execute('''
        CREATE TABLE IF NOT EXISTS reports (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            news_id INTEGER NOT NULL,
            file_name TEXT NOT NULL,
            file_data BLOB NOT NULL,
            file_type TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (news_id) REFERENCES news(id)
        )
        ''')
        db.commit()

@app.teardown_appcontext
def close_db(e=None):
    db = g.pop('db', None)
    if db is not None:
        db.close()

# 初始化数据库
init_db()

# AI生成函数保持不变
@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=4, max=10))
def generate_with_deepseek(url):
    """使用DeepSeek API生成新闻内容"""
    headers = {
        "Authorization": f"Bearer {DEEPSEEK_API_KEY}",
        "Content-Type": "application/json"
    }
    
    prompt = f"""请根据以下URL内容生成新闻条目：
1. 一个简洁的中文标题（不超过20字）
2. 一段150字左右的中文摘要

URL: {url}

请用以下格式返回：
标题：[生成的标题]
摘要：[生成的摘要]"""
    
    data = {
        "model": "deepseek-chat",
        "messages": [
            {"role": "user", "content": prompt}
        ],
        "temperature": 0.7,
        "max_tokens": 500
    }
    
    try:
        response = requests.post(DEEPSEEK_API_URL, json=data, headers=headers, timeout=30)
        response.raise_for_status()
        result = response.json()
        
        content = result['choices'][0]['message']['content']
        title = content.split("标题：")[1].split("\n")[0].strip()
        summary = content.split("摘要：")[1].strip()
        
        return {
            "title": title,
            "summary": summary,
            "is_ai_generated": True
        }
    except Exception as e:
        raise Exception(f"AI服务调用失败: {str(e)}")

# 添加获取所有标签的API
@app.route('/api/tags', methods=['GET'])
def get_all_tags():
    try:
        db = get_db()
        tags = db.execute('SELECT id, name FROM tags ORDER BY name').fetchall()
        return jsonify([dict(row) for row in tags])
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 添加新闻标签管理API
@app.route('/api/news/<int:news_id>/tags', methods=['GET', 'POST', 'DELETE'])
def manage_news_tags(news_id):
    db = get_db()
    
    if request.method == 'GET':
        # 获取新闻的标签
        tags = db.execute('''
            SELECT t.id, t.name FROM tags t
            JOIN news_tags nt ON nt.tag_id = t.id
            WHERE nt.news_id = ?
        ''', (news_id,)).fetchall()
        return jsonify([dict(row) for row in tags])
    
    data = request.get_json()
    if 'tag_id' not in data:
        return jsonify({"error": "tag_id is required"}), 400
    
    if request.method == 'POST':
        # 添加标签
        try:
            db.execute('INSERT OR IGNORE INTO news_tags (news_id, tag_id) VALUES (?, ?)', 
                       (news_id, data['tag_id']))
            db.commit()
            return jsonify({"success": True})
        except Exception as e:
            return jsonify({"error": str(e)}), 500
    
    elif request.method == 'DELETE':
        # 删除标签
        try:
            db.execute('DELETE FROM news_tags WHERE news_id = ? AND tag_id = ?', 
                       (news_id, data['tag_id']))
            db.commit()
            return jsonify({"success": True})
        except Exception as e:
            return jsonify({"error": str(e)}), 500

# 添加创建标签的API
@app.route('/api/tags', methods=['POST'])
def create_tag():
    data = request.get_json()
    if 'name' not in data:
        return jsonify({"error": "name is required"}), 400
    
    try:
        db = get_db()
        cursor = db.execute('INSERT INTO tags (name) VALUES (?)', (data['name'],))
        db.commit()
        return jsonify({"id": cursor.lastrowid, "name": data['name']}), 201
    except sqlite3.IntegrityError:
        return jsonify({"error": "Tag already exists"}), 400
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 添加按标签获取新闻的API
@app.route('/api/news/by_tag/<int:tag_id>', methods=['GET'])
def get_news_by_tag(tag_id):
    try:
        db = get_db()
        news_items = db.execute('''
            SELECT 
                n.id, 
                n.date, 
                n.title, 
                n.summary, 
                n.features, 
                n.url,
                n.source,
                n.is_ai_generated,
                CASE WHEN r.id IS NOT NULL THEN 1 ELSE 0 END as has_report
            FROM news n
            JOIN news_tags nt ON nt.news_id = n.id
            LEFT JOIN reports r ON r.news_id = n.id
            WHERE nt.tag_id = ?
            GROUP BY n.id
            ORDER BY n.date DESC, n.created_at DESC
        ''', (tag_id,)).fetchall()
        
        return jsonify([dict(row) for row in news_items])
    except Exception as e:
        return jsonify({"error": str(e)}), 500
@app.route('/static/<path:filename>')
def static_files(filename):
    return send_from_directory('static', filename)

# 在app.py中添加删除新闻的API端点
@app.route('/api/news/<int:news_id>', methods=['DELETE'])
def delete_news(news_id):
    try:
        db = get_db()
        # 先删除关联的报告
        db.execute('DELETE FROM reports WHERE news_id = ?', (news_id,))
        # 再删除新闻
        db.execute('DELETE FROM news WHERE id = ?', (news_id,))
        db.commit()
        return jsonify({"success": True})
    except Exception as e:
        app.logger.error(f"删除新闻失败: {str(e)}")
        return jsonify({"error": "删除新闻失败"}), 500


@app.route('/api/news/<int:news_id>', methods=['PUT'])
def update_news(news_id):
    data = request.get_json()
    try:
        db = get_db()
        db.execute('''
            UPDATE news 
            SET title=?, summary=?, features=?, url=?
            WHERE id=?
        ''', (
            data['title'],
            data['summary'],
            data.get('features', ''),
            data.get('url'),
            news_id
        ))
        db.commit()
        return jsonify({"success": True})
    except Exception as e:
        app.logger.error(f"更新新闻失败: {str(e)}")
        return jsonify({"error": "更新新闻失败"}), 500

# API端点更新为SQLite操作
@app.route('/api/dates', methods=['GET'])
def get_available_dates():
    try:
        db = get_db()
        dates = db.execute('''
            SELECT DISTINCT date FROM news ORDER BY date DESC
        ''').fetchall()
        
        return jsonify([
            {"date": row['date'], "display": format_display_date(row['date'])}
            for row in dates
        ])
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/reports', methods=['GET'])
def get_report_by_news_id():
    news_id = request.args.get('news_id')
    if not news_id:
        return jsonify({"error": "news_id parameter is required"}), 400
    
    try:
        db = get_db()
        report = db.execute('''
            SELECT id FROM reports WHERE news_id = ? LIMIT 1
        ''', (news_id,)).fetchone()
        
        if not report:
            return jsonify({"error": "Report not found"}), 404
            
        return jsonify({"id": report['id']})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/news', methods=['GET'])
def get_news_by_date():
    date = request.args.get('date')
    if not date:
        return jsonify({"error": "Date parameter is required"}), 400
    
    try:
        db = get_db()
        news_items = db.execute('''
            SELECT 
                news.id, 
                news.date, 
                news.title, 
                news.summary, 
                news.features, 
                news.url,
                CASE WHEN reports.id IS NOT NULL THEN 1 ELSE 0 END as has_report
            FROM news 
            LEFT JOIN reports ON reports.news_id = news.id
            WHERE news.date = ?
            GROUP BY news.id
            ORDER BY news.created_at DESC
        ''', (date,)).fetchall()
        
        return jsonify([dict(row) for row in news_items])
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/news/manual', methods=['POST'])
def add_news_manually():
    try:
        data = request.get_json()
        required_fields = ['title', 'summary', 'date']
        for field in required_fields:
            if field not in data:
                return jsonify({"error": f"Missing required field: {field}"}), 400
        
        db = get_db()
        cursor = db.execute('''
            INSERT INTO news (date, title, summary, features, url, source, is_ai_generated)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ''', (
            data['date'],
            data['title'],
            data['summary'],
            data.get('features', ''),
            data.get('url'),
            'manual',
            0
        ))
        db.commit()
        
        return jsonify({
            "id": cursor.lastrowid,
            "title": data['title'],
            "summary": data['summary'],
            "features": data.get('features', ''),
            "url": data.get('url'),
            "date": data['date'],
            "has_report": False,
            "is_ai_generated": False
        }), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/news', methods=['POST'])
def add_news_by_url():
    data = request.get_json()
    if not data.get('url'):
        return jsonify({"error": "URL is required"}), 400
    
    try:
        ai_result = generate_with_deepseek(data['url'])
        
        db = get_db()
        cursor = db.execute('''
            INSERT INTO news (date, title, summary, url, source, is_ai_generated)
            VALUES (?, ?, ?, ?, ?, ?)
        ''', (
            data.get('date', datetime.now().strftime('%Y-%m-%d')),
            ai_result['title'],
            ai_result['summary'],
            data['url'],
            'ai',
            1
        ))
        db.commit()
        
        return jsonify({
            "id": cursor.lastrowid,
            "title": ai_result['title'],
            "summary": ai_result['summary'],
            "url": data['url'],
            "date": data.get('date'),
            "has_report": False,
            "is_ai_generated": True
        }), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 提交体验报告接口

@app.route('/api/reports/<int:news_id>', methods=['GET'])
def get_experience_report(news_id):
    try:
        db = get_db()
        report = db.execute('''
            SELECT id, content, rating, strftime('%Y-%m-%d %H:%M', created_at) as created_at
            FROM reports WHERE news_id = ?
        ''', (news_id,)).fetchone()
        
        if not report:
            return jsonify({"error": "Report not found"}), 404
        
        return jsonify(dict(report))
    except Exception as e:
        return jsonify({"error": str(e)}), 500



# 查看Word内容接口
@app.route('/api/reports/<int:report_id>/view')
def view_report(report_id):
    try:
        db = get_db()
        report = db.execute('''
            SELECT file_name, file_data, file_type FROM reports WHERE id = ?
        ''', (report_id,)).fetchone()
        
        if not report:
            return jsonify({"error": "报告不存在"}), 404
            
        # 直接返回文件内容供浏览器预览
        return send_file(
            io.BytesIO(report['file_data']),
            mimetype=report['file_type'],
            as_attachment=False,
            download_name=report['file_name']
        )
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 获取新闻对应的报告ID
@app.route('/api/reports', methods=['POST'])
def submit_experience_report():
    try:
        if 'file' not in request.files:
            return jsonify({"error": "未上传文件"}), 400
        
        file = request.files['file']
        news_id = request.form.get('news_id')
        
        if not news_id:
            return jsonify({"error": "news_id不能为空"}), 400
        
        if not file.filename.lower().endswith(('.doc', '.docx')):
            return jsonify({"error": "只支持Word文档(.doc, .docx)"}), 400
        
        db = get_db()
        db.execute('''
            INSERT INTO reports (news_id, file_name, file_data, file_type)
            VALUES (?, ?, ?, ?)
        ''', (
            news_id,
            secure_filename(file.filename),
            file.read(),
            file.content_type
        ))
        db.commit()
        return jsonify({"success": True}), 201
    except Exception as e:
        app.logger.error(f"提交体验报告失败: {str(e)}")
        return jsonify({"error": "服务器内部错误"}), 500

@app.route('/api/reports/<int:report_id>/download')
def download_report(report_id):
    try:
        db = get_db()
        report = db.execute('''
            SELECT file_name, file_data, file_type FROM reports WHERE id = ?
        ''', (report_id,)).fetchone()
        
        if not report or not report['file_data']:
            return jsonify({"error": "File not found"}), 404
            
        response = make_response(report['file_data'])
        response.headers['Content-Type'] = report['file_type']
        response.headers['Content-Disposition'] = f'attachment; filename={report["file_name"]}'
        return response
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 保持原有的路由
@app.route('/')
def index():
    return render_template('index.html')

@app.route('/daily')
def daily():
    return render_template('daily.html')

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5010, debug=True)