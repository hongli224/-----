

document.addEventListener('DOMContentLoaded', function() {
    if (document.getElementById('news-container')) {
        loadDailyNews();
    }
});

async function loadDailyNews() {
    try {
        const urlParams = new URLSearchParams(window.location.search);
        const date = urlParams.get('date');
        
        const response = await fetch(`/api/news?date=${date}`);
        if (!response.ok) throw new Error('加载新闻失败');
        
        const newsItems = await response.json();
        const newsContainer = document.getElementById('news-container');
        newsContainer.innerHTML = '';
        
        // 添加序号变量
        let index = 1;
        newsItems.forEach(item => {
            const newsItem = renderNewsItem(item, index); // 传入序号
            newsContainer.appendChild(newsItem);
            index++;
        });
    } catch (error) {
        console.error('加载新闻失败:', error);
    }
}

// 修改renderNewsItem函数接收序号参数
// 在renderNewsItem函数中添加查看原新闻和删除按钮
// function renderNewsItem(item, index) {
//     const div = document.createElement('div');
//     div.className = 'news-item';
//     div.dataset.id = item.id;
    
//     // 去除标题中可能已经存在的序号
//     const cleanTitle = item.title.replace(/^\d+\.\s*/, '');
    
//     div.innerHTML = `
//         <div class="news-title">${index}. ${cleanTitle || '无标题'}</div>
//         <div class="news-summary"><strong>概述：</strong><br>${item.summary || '暂无概述'}</div>
//         <div class="news-features"><strong>主要功能：</strong><br>${item.features || '暂无功能描述'}</div>
//         <div class="news-actions">
//             <button class="edit-button" onclick="editNews('${item.id}')">编辑</button>
//             ${item.url ? `<button class="action-button" onclick="window.open('${item.url}', '_blank')">查看原新闻</button>` : ''}
//             <button class="action-button view-history" onclick="viewHistory('${item.id}')">查看历史</button>
//             ${item.has_report ? 
//                 `<button class="action-button" onclick="viewExperienceReport('${item.id}')">查看体验报告</button>` : 
//                 `<button class="action-button" onclick="submitExperienceReport('${item.id}')">提交体验报告</button>`}
//             <button class="delete-button" onclick="deleteNews('${item.id}')">删除</button>
//         </div>
//     `;
    
//     return div;

// }

function renderNewsItem(item, index) {
    const div = document.createElement('div');
    div.className = 'news-item';
    div.dataset.id = item.id;
    
    // 去除标题中可能已经存在的序号
    const cleanTitle = item.title.replace(/^\d+\.\s*/, '');
    
    div.innerHTML = `
        <div class="news-title">${index}. ${cleanTitle || '无标题'}</div>
        <div class="news-summary"><strong>概述：</strong><br>${item.summary || '暂无概述'}</div>
        <div class="news-features"><strong>主要功能：</strong><br>${item.features || '暂无功能描述'}</div>
        <div class="tags-container" id="tags-${item.id}"></div>
        <div class="news-actions">
            <button class="edit-button" onclick="editNews('${item.id}')">编辑</button>
            ${item.url ? `<button class="action-button" onclick="window.open('${item.url}', '_blank')">查看原新闻</button>` : ''}
            <button class="action-button view-history" onclick="viewHistory('${item.id}')">查看历史</button>
            ${item.has_report ? 
                `<button class="action-button" onclick="viewExperienceReport('${item.id}')">查看体验报告</button>` : 
                `<button class="action-button" onclick="submitExperienceReport('${item.id}')">提交体验报告</button>`}
            <button class="delete-button" onclick="deleteNews('${item.id}')">删除</button>
        </div>
    `;
    
    // 加载标签
    loadTagsForNews(item.id);
    
    return div;
}
async function loadTagsForNews(newsId) {
    try {
        const response = await fetch(`/api/news/${newsId}/tags`);
        if (!response.ok) return;
        
        const tags = await response.json();
        const container = document.getElementById(`tags-${newsId}`);
        if (!container) return;
        
        container.innerHTML = '';
        tags.forEach(tag => {
            const tagElement = document.createElement('div');
            tagElement.className = 'tag';
            tagElement.innerHTML = `
                ${tag.name}
                <span class="remove-tag" onclick="removeTagFromNews(${newsId}, ${tag.id})">&times;</span>
            `;
            container.appendChild(tagElement);
        });
    } catch (error) {
        console.error('加载标签失败:', error);
    }
}
async function addTagToNews(newsId) {
    const selector = document.getElementById(`edit-tag-selector-${newsId}`);
    const tagId = selector.value;
    if (!tagId) return;
    
    try {
        const response = await fetch(`/api/news/${newsId}/tags`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ tag_id: tagId })
        });
        
        if (!response.ok) throw new Error('添加标签失败');
        
        // 修改这里：使用 loadTagsForEdit 而不是 loadTagsForEdit
        loadTagsForNews(newsId);  // 刷新标签显示
        selector.value = '';  // 重置选择器
    } catch (error) {
        alert('添加标签失败: ' + error.message);
    }
}
async function removeTagFromNews(newsId, tagId) {
    try {
        const response = await fetch(`/api/news/${newsId}/tags`, {
            method: 'DELETE',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ tag_id: tagId })
        });
        
        if (!response.ok) throw new Error('移除标签失败');
        
        // 修改这里：使用 loadTagsForNews 而不是 loadTagsForEdit
        loadTagsForNews(newsId);  // 刷新标签显示
    } catch (error) {
        alert('移除标签失败: ' + error.message);
    }
}
async function addTagToManualNews() {
    const selector = document.getElementById('manual-tag-selector');
    const tagId = selector.value;
    if (!tagId) return;
    
    try {
        // 这里需要获取当前正在编辑的新闻ID
        // 如果是新建新闻，需要先创建新闻再添加标签
        alert('请先提交新闻，然后在编辑页面添加标签');
    } catch (error) {
        alert('添加标签失败: ' + error.message);
    }
}
async function createNewTag(newsId) {
    const input = document.getElementById(`edit-new-tag-${newsId}`);
    const name = input.value.trim();
    if (!name) return;
    
    try {
        const response = await fetch('/api/tags', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ name })
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || '创建标签失败');
        }
        
        // 刷新标签选择器
        await loadTagSelectorForEdit(newsId);
        // 清空输入框
        input.value = '';
    } catch (error) {
        alert('创建标签失败: ' + error.message);
    }
}
async function createNewTagForManualNews() {
    const input = document.getElementById('manual-new-tag');
    const name = input.value.trim();
    if (!name) return;
    
    try {
        const response = await fetch('/api/tags', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ name })
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || '创建标签失败');
        }
        
        // 刷新标签选择器
        await loadTagSelector();
        input.value = '';
    } catch (error) {
        alert('创建标签失败: ' + error.message);
    }
}
// async function loadTagSelector() {
//     try {
//         const response = await fetch('/api/tags');
//         if (!response.ok) return;
        
//         const tags = await response.json();
//         const selector = document.getElementById('tag-selector');
        
//         // 保留第一个选项
//         selector.innerHTML = '<option value="">选择标签...</option>';
        
//         tags.forEach(tag => {
//             const option = document.createElement('option');
//             option.value = tag.id;
//             option.textContent = tag.name;
//             selector.appendChild(option);
//         });
//     } catch (error) {
//         console.error('加载标签选择器失败:', error);
//     }
// }
// function getCurrentNewsId() {
//     const modal = document.querySelector('.modal');
//     if (!modal) return null;
    
//     // 从URL或模态框数据属性中获取newsId
//     // 这里需要根据你的实际UI结构进行调整
//     const urlParams = new URLSearchParams(window.location.search);
//     return urlParams.get('newsId') || modal.dataset.newsId;
// }
async function loadTagSelector() {
    try {
        const response = await fetch('/api/tags');
        if (!response.ok) {
            console.error('获取标签失败:', response.status);
            return;
        }
        
        const tags = await response.json();
        const selector = document.getElementById('manual-tag-selector'); // 确保ID匹配
        
        if (!selector) {
            console.error('未找到标签选择器元素');
            return;
        }

        // 清空并重新填充选项
        selector.innerHTML = '<option value="">选择标签...</option>';
        tags.forEach(tag => {
            const option = document.createElement('option');
            option.value = tag.id;
            option.textContent = tag.name;
            selector.appendChild(option);
        });
    } catch (error) {
        console.error('加载标签选择器失败:', error);
    }
}


// 添加删除新闻函数
async function deleteNews(newsId) {
    if (!confirm('确定要删除这条新闻吗？此操作不可恢复。')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/news/${newsId}`, {
            method: 'DELETE'
        });
        
        if (!response.ok) {
            throw new Error('删除失败');
        }
        
        loadDailyNews(); // 刷新列表
    } catch (error) {
        console.error('删除新闻失败:', error);
        alert('删除新闻失败: ' + error.message);
    }
}


// 提交新闻URL - 更新为使用真实API
async function submitNewsUrl(url) {
    try {
        const response = await fetch('/api/news', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ url })
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            // 更友好的错误提示
            if (errorData.error.includes("不合适内容")) {
                throw new Error("内容未通过审核，请尝试其他URL");
            } else {
                throw new Error(errorData.error || '提交失败');
            }
        }
        // ... 其余代码不变 ...
    } catch (error) {
        console.error('Error:', error);
        alert('提交失败: ' + error.message);
    }
}

// 查看体验报告 - 更新为使用真实API
async function viewExperienceReport(newsId) {
    try {
        // 获取报告ID
        const response = await fetch(`/api/reports?news_id=${newsId}`);
        if (!response.ok) throw new Error('获取报告失败');
        
        const report = await response.json();
        
        // 在新标签页中打开Word预览
        window.open(`/api/reports/${report.id}/view`, '_blank');
    } catch (error) {
        console.error('Error:', error);
        alert('获取体验报告时出错: ' + error.message);
    }
}

// 提交体验报告 - 更新为使用真实API
async function submitExperienceReport(newsId) {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'block';
    modal.innerHTML = `
        <div class="modal-content" style="width: 80%; max-width: 600px;">
            <span class="close" onclick="this.parentElement.parentElement.remove()">&times;</span>
            <h2>提交体验报告</h2>
            <form id="report-form">
                <div style="margin: 15px 0;">
                    <label>上传Word文档:</label>
                    <input type="file" id="report-file" accept=".doc,.docx" required>
                </div>
                <button type="button" onclick="handleReportSubmit(${newsId})">提交</button>
            </form>
        </div>
    `;
    document.body.appendChild(modal);
}
// 加载日期列表 - 从后端API获取真实数据
async function loadDateList() {
    try {
        const response = await fetch('/api/dates');
        if (!response.ok) {
            throw new Error('获取日期列表失败');
        }
        
        const dates = await response.json();
        const dateListContainer = document.getElementById('date-list');
        dateListContainer.innerHTML = '';
        
        if (dates.length === 0) {
            dateListContainer.innerHTML = '<p>暂无可用日期</p>';
            return;
        }
        
        dates.forEach(item => {
            const dateCard = document.createElement('div');
            dateCard.className = 'date-card';
            dateCard.innerHTML = `
                <h3>${item.display}</h3>
                <p>点击查看</p>
            `;
            dateCard.addEventListener('click', () => {
                window.location.href = `/daily?date=${item.date}`;
            });
            dateListContainer.appendChild(dateCard);
        });
    } catch (error) {
        console.error('加载日期列表失败:', error);
        document.getElementById('date-list').innerHTML = `
            <div class="error">加载日期列表失败，请刷新重试</div>
        `;
    }
}

async function handleReportSubmit(newsId) {
    const fileInput = document.getElementById('report-file');
    if (!fileInput.files[0]) {
        alert('请选择Word文档');
        return;
    }

    const formData = new FormData();  // 添加这行
    formData.append('news_id', newsId);
    formData.append('file', fileInput.files[0]);

    try {
        const response = await fetch('/api/reports', {
            method: 'POST',
            body: formData
        });

        const result = await response.text(); // 先作为文本读取
        try {
            const data = JSON.parse(result); // 尝试解析为JSON
            if (!response.ok) {
                throw new Error(data.error || '提交失败');
            }
            alert('体验报告提交成功!');
            document.querySelector('.modal').remove();
            loadDailyNews();
        } catch (e) {
            // 如果不是JSON，可能是HTML错误页面
            console.error('服务器返回非JSON响应:', result);
            throw new Error('服务器返回了错误页面，请检查后端日志');
        }
    } catch (error) {
        console.error('Error:', error);
        alert('提交体验报告时出错: ' + error.message);
    }
}





// 加载日期列表
function loadDateList() {
    // 这里应该从后端API获取日期列表
    // 模拟数据
    const dates = [
        { date: '2025-7-30', display: '2025年7月30日' },
        { date: '2025-7-31', display: '2025年7月31日' },
        { date: '2025-8-1', display: '2025年8月1日' }
    ];
    
    const dateListContainer = document.querySelector('.date-list');
    
    dates.forEach(item => {
        const dateCard = document.createElement('div');
        dateCard.className = 'date-card';
        dateCard.innerHTML = `
            <h3>${item.display}</h3>
            <p>点击进入</p>
        `;
        dateCard.addEventListener('click', () => {
            window.location.href = `/daily?date=${item.date}`;
        });
        dateListContainer.appendChild(dateCard);
    });
}

// 添加编辑功能
function editNews(newsId) {
    const newsItem = document.querySelector(`.news-item[data-id="${newsId}"]`);
    if (!newsItem) return;
    
    // 去除标题中的序号
    const title = newsItem.querySelector('.news-title').textContent.replace(/^\d+\.\s*/, '');
    const summary = newsItem.querySelector('.news-summary').textContent.replace('概述：\n', '');
    const featuresElement = newsItem.querySelector('.news-features');
    const features = featuresElement ? 
        featuresElement.innerHTML.replace('<strong>主要功能：</strong><br>', '').replace(/<br>/g, '\n') : 
        '';
    
    // 创建编辑界面，包含标签管理区域
    newsItem.innerHTML = `
        <input type="text" class="edit-field" data-field="title" value="${escapeHtml(title)}">
        <strong>概述：</strong><br>
        <textarea class="edit-field edit-textarea" data-field="summary">${escapeHtml(summary)}</textarea>
        <strong>主要功能：</strong><br>
        <textarea class="edit-field edit-textarea" data-field="features">${escapeHtml(features)}</textarea>
        
        <!-- 添加标签管理区域 -->
        <div class="tag-management">
            <h4>标签管理</h4>
            <div class="tags-container" id="edit-tags-${newsId}"></div>
            <div class="add-tag-container">
                <select class="tag-selector" id="edit-tag-selector-${newsId}">
                    <option value="">选择标签...</option>
                </select>
                <button type="button" onclick="addTagToNews('${newsId}')">添加</button>
                <input type="text" class="new-tag-name" id="edit-new-tag-${newsId}" placeholder="新标签名称">
                <button type="button" onclick="createNewTag('${newsId}')">创建</button>
            </div>
        </div>
        
        <div class="news-actions">
            <button class="save-button" onclick="saveNews('${newsId}')">保存</button>
            <button class="cancel-button" onclick="cancelEdit('${newsId}')">取消</button>
        </div>
    `;
    
    // 加载标签选择器和当前标签
    loadTagSelectorForEdit(newsId);
    loadTagsForEdit(newsId);
}
// 为编辑界面加载标签选择器
async function loadTagSelectorForEdit(newsId) {
    try {
        const response = await fetch('/api/tags');
        if (!response.ok) return;
        
        const tags = await response.json();
        const selector = document.getElementById(`edit-tag-selector-${newsId}`);
        
        selector.innerHTML = '<option value="">选择标签...</option>';
        tags.forEach(tag => {
            const option = document.createElement('option');
            option.value = tag.id;
            option.textContent = tag.name;
            selector.appendChild(option);
        });
    } catch (error) {
        console.error('加载标签选择器失败:', error);
    }
}

// 辅助函数：防止XSS攻击
function escapeHtml(unsafe) {
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

async function saveNews(newsId) {
    const newsItem = document.querySelector(`.news-item[data-id="${newsId}"]`);
    const fields = {
        title: newsItem.querySelector('[data-field="title"]').value,
        summary: newsItem.querySelector('[data-field="summary"]').value,
        features: newsItem.querySelector('[data-field="features"]').value
    };
    
    try {
        const response = await fetch(`/api/news/${newsId}`, {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(fields)
        });
        
        if (!response.ok) throw new Error('更新失败');
        loadDailyNews();  // 刷新列表
    } catch (error) {
        alert('保存失败: ' + error.message);
    }
}

function cancelEdit(newsId) {
    loadDailyNews();  // 简单刷新取消编辑
}



// 设置添加新闻模态框
function setupAddNewsModal() { 
    try {
        const modal = document.getElementById("add-news-modal");
        const btn = document.getElementById("add-news-btn");
        const span = document.getElementsByClassName("close")[0];
        
        // 加载标签选择器
        loadTagSelector();
        
        // 选项卡切换
        document.querySelectorAll('.tab-button').forEach(button => {
            button.addEventListener('click', () => {
                document.querySelectorAll('.tab-button').forEach(btn => btn.classList.remove('active'));
                document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
                
                button.classList.add('active');
                document.getElementById(button.dataset.tab + '-form').classList.add('active');
            });
        });
        
        // 手动表单提交
        document.getElementById('manual-form').addEventListener('submit', function(e) {
            e.preventDefault();
            const title = document.getElementById('manual-title').value;
            const summary = document.getElementById('manual-summary').value;
            const features = document.getElementById('manual-features').value;
            const url = document.getElementById('manual-url').value || null;
            
            submitNewsManually(title, summary, features, url);
        });
        
        // AI表单提交
        document.getElementById('ai-form').addEventListener('submit', function(e) {
            e.preventDefault();
            const url = document.getElementById('ai-url').value;
            submitNewsUrl(url);
        });
        
        // 原有模态框显示/隐藏逻辑
        btn.onclick = () => modal.style.display = "block";
        span.onclick = () => modal.style.display = "none";
        window.onclick = (event) => {
            if (event.target == modal) modal.style.display = "none";
        }
    } catch (error) {
        console.error("初始化模态框失败:", error);
    }
}
// 修改手动提交函数
async function submitNewsManually(title, summary, features, url) {
    const date = new URLSearchParams(window.location.search).get('date') || 
                 new Date().toISOString().split('T')[0];
    
    try {
        const response = await fetch('/api/news/manual', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ 
                title, 
                summary, 
                features,
                url,
                date
            })
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || '提交失败');
        }
        
        const newNews = await response.json();
        // 提交成功后可以在这里添加标签
        // 需要先获取用户选择的标签
        
        // 重新加载新闻列表
        loadDailyNews();
        document.getElementById('add-news-modal').style.display = "none";
        resetForms();
    } catch (error) {
        console.error('Error:', error);
        alert('提交失败: ' + error.message);
    }
}


// 重置表单
function resetForms() {
    document.getElementById('manual-title').value = '';
    document.getElementById('manual-summary').value = '';
    document.getElementById('manual-features').value = '';
    document.getElementById('manual-url').value = '';
    document.getElementById('ai-url').value = '';
}

// 辅助函数：格式化日期显示
function formatDisplayDate(dateStr) {
    const date = new Date(dateStr);
    return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

// 以下函数需要与后端API交互
async function viewHistory(newsId) {
    try {
        // 获取新闻的标签
        const tagsResponse = await fetch(`/api/news/${newsId}/tags`);
        if (!tagsResponse.ok) throw new Error('获取标签失败');
        
        const tags = await tagsResponse.json();
        if (tags.length === 0) {
            alert('此新闻没有标签，无法查看历史');
            return;
        }
        
        // 使用第一个标签获取相关新闻
        const newsResponse = await fetch(`/api/news/by_tag/${tags[0].id}`);
        if (!newsResponse.ok) throw new Error('获取历史新闻失败');
        
        const relatedNews = await newsResponse.json();
        
        // 显示历史新闻模态框
        showHistoryModal(tags[0].name, relatedNews);
    } catch (error) {
        alert('查看历史失败: ' + error.message);
    }
}
// 显示历史新闻模态框
function showHistoryModal(tagName, newsItems) {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'block';
    
    let content = `
        <div class="modal-content" style="width: 80%; max-width: 800px;">
            <span class="close" onclick="this.parentElement.parentElement.remove()">&times;</span>
            <h2>标签 "${tagName}" 的历史新闻</h2>
            <div class="history-container">
    `;
    
    if (newsItems.length === 0) {
        content += '<p>没有找到相关历史新闻</p>';
    } else {
        // 按日期分组
        const newsByDate = {};
        newsItems.forEach(item => {
            if (!newsByDate[item.date]) {
                newsByDate[item.date] = [];
            }
            newsByDate[item.date].push(item);
        });
        
        // 按日期排序(最新在前)
        const sortedDates = Object.keys(newsByDate).sort((a, b) => new Date(b) - new Date(a));
        
        sortedDates.forEach(date => {
            content += `<h3>${formatDisplayDate(date)}</h3>`;
            newsByDate[date].forEach((item, index) => {
                content += `
                    <div class="history-item">
                        <div class="history-title">${index + 1}. ${item.title}</div>
                        <div class="history-summary">${item.summary}</div>
                    </div>
                `;
            });
        });
    }
    
    content += `
            </div>
        </div>
    `;
    
    modal.innerHTML = content;
    document.body.appendChild(modal);
}




