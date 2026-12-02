const uuidv4 = () => crypto.randomUUID();
// import './style.css'; // HTML includes it directly for simplicity

// --- STATE MANAGEMENT ---
const state = {
    jobs: JSON.parse(localStorage.getItem('job-tracker-jobs')) || [],
    view: 'dashboard'
};

const saveState = () => {
    localStorage.setItem('job-tracker-jobs', JSON.stringify(state.jobs));
    renderDashboard();
    renderStats();
};

const addJob = (job) => {
    state.jobs.push({ ...job, id: crypto.randomUUID(), date: new Date().toISOString() });
    saveState();
};

const updateJobStatus = (id, newStatus) => {
    const job = state.jobs.find(j => j.id === id);
    if (job) {
        job.status = newStatus;
        saveState();
    }
};

const deleteJob = (id) => {
    state.jobs = state.jobs.filter(j => j.id !== id);
    saveState();
};

// --- RAG / SEARCH LOGIC ---
// Simple client-side RAG implementation
const performRAG = async (query) => {
    // 1. Retrieval
    // Simple keyword matching / scoring
    const keywords = query.toLowerCase().split(/[\s,?.!]+/).filter(w => w.length >= 2);

    const scoredJobs = state.jobs.map(job => {
        let score = 0;
        const text = `${job.title} ${job.company} ${job.description}`.toLowerCase();
        keywords.forEach(word => {
            if (text.includes(word)) score += 1;
        });
        return { job, score };
    });

    const topDocs = scoredJobs.filter(item => item.score > 0).sort((a, b) => b.score - a.score).slice(0, 3);

    // 2. Generation (Simulated)
    // In a real app, we would send `topDocs` + `query` to an LLM.
    // Here we simulate the LLM response.

    await new Promise(r => setTimeout(r, 600)); // Simulate network

    if (topDocs.length === 0) {
        return "I couldn't find any job applications in your records that match that query. Try adding more details to your job descriptions.";
    }

    const jobList = topDocs.map(d => `• **${d.job.title} at ${d.job.company}**`).join('\n');
    const contextSummary = topDocs[0].job.description.slice(0, 100) + "...";

    // Simple "Generative" templates based on query type
    if (query.toLowerCase().includes('salary') || query.toLowerCase().includes('pay')) {
        return `Based on the job descriptions, here are the roles that might be relevant:\n\n${jobList}\n\nHowever, I don't see specific salary numbers explicitly mentioned in the snippets I retrieved. You might want to check the full description for ${topDocs[0].job.company}.`;
    }

    if (query.toLowerCase().includes('skill') || query.toLowerCase().includes('technologies') || query.toLowerCase().includes('stack')) {
        return `I found these jobs matching your skills/requirements:\n\n${jobList}\n\nThe top match, **${topDocs[0].job.company}**, specifically mentions terms from your query. It seems like a good fit for your profile!`;
    }

    return `I found ${topDocs.length} relevant applications for you:\n\n${jobList}\n\nThese roles matched your query "${query}". logic suggests you should prioritize **${topDocs[0].job.company}** as it had the highest relevance score.`;
};


// --- UI RENDERING ---

const renderStats = () => {
    document.getElementById('total-jobs').innerText = state.jobs.length;
    document.getElementById('interview-jobs').innerText = state.jobs.filter(j => j.status === 'Interview').length;
    document.getElementById('offer-jobs').innerText = state.jobs.filter(j => j.status === 'Offer').length;
};

const renderJobCard = (job) => {
    const card = document.createElement('div');
    card.className = 'job-card';
    card.innerHTML = `
    <div class="job-title">${job.title}</div>
    <div class="job-company">${job.company}</div>
    <div class="job-date">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
      ${new Date(job.date).toLocaleDateString()}
    </div>
  `;
    card.draggable = true;
    card.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', job.id);
        card.classList.add('dragging');
    });
    card.addEventListener('dragend', () => card.classList.remove('dragging'));
    return card;
};

const renderDashboard = () => {
    ['Applied', 'Interview', 'Offer', 'Rejected'].forEach(status => {
        const col = document.getElementById(`list-${status}`);
        col.innerHTML = '';
        const jobs = state.jobs.filter(j => j.status === status);

        // Update count in header
        col.parentElement.querySelector('.count').innerText = jobs.length;

        jobs.forEach(job => {
            col.appendChild(renderJobCard(job));
        });
    });
};


// --- EVENT LISTENERS ---

document.addEventListener('DOMContentLoaded', () => {
    renderDashboard();
    renderStats();

    // Navigation
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const viewId = `view-${btn.dataset.view}`;
            document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
            document.getElementById(viewId).classList.add('active');
        });
    });

    // Modal
    const modal = document.getElementById('job-modal');
    document.getElementById('add-job-btn').addEventListener('click', () => modal.classList.add('active'));
    document.querySelector('.close-modal').addEventListener('click', () => modal.classList.remove('active'));

    // Add Job Form
    document.getElementById('job-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const formData = new FormData(e.target);
        const job = {
            company: formData.get('company'),
            title: formData.get('title'),
            status: formData.get('status'),
            description: formData.get('description')
        };
        addJob(job);
        e.target.reset();
        modal.classList.remove('active');
    });

    // Drag and Drop (Kanban)
    document.querySelectorAll('.column').forEach(col => {
        col.addEventListener('dragover', e => {
            e.preventDefault();
            col.style.background = 'rgba(15, 23, 42, 0.6)';
        });
        col.addEventListener('dragleave', () => {
            col.style.background = 'rgba(15, 23, 42, 0.4)';
        });
        col.addEventListener('drop', e => {
            e.preventDefault();
            col.style.background = 'rgba(15, 23, 42, 0.4)';
            const id = e.dataTransfer.getData('text/plain');
            const newStatus = col.dataset.status;
            updateJobStatus(id, newStatus);
        });
    });

    // Chat / RAG
    const chatInput = document.getElementById('chat-input');
    const sendBtn = document.getElementById('send-chat-btn');
    const messagesBox = document.getElementById('chat-messages');

    const addMessage = (text, type = 'system') => {
        const div = document.createElement('div');
        div.className = `message ${type}`;
        // Parse markdown-ish (simple bold)
        div.innerHTML = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
        messagesBox.appendChild(div);
        messagesBox.scrollTop = messagesBox.scrollHeight;
    };

    const handleSend = async () => {
        const query = chatInput.value.trim();
        if (!query) return;

        addMessage(query, 'user');
        chatInput.value = '';

        // Show typing or loading state if we want, but simple for now
        const response = await performRAG(query);
        addMessage(response, 'system');
    };

    sendBtn.addEventListener('click', handleSend);
    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSend();
    });

});
