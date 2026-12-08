let currentLang = 'en';
let currentUser = JSON.parse(localStorage.getItem('cpo_user')) || null;

// CBT Test State
let activeQuestions = [];
let currentQIndex = 0;
let userResponses = {};
let questionStatus = {};
let questionTimes = {};
let globalTimerSeconds = 0;
let timerInterval = null;
let qTimerInterval = null;
let serverCustomMocks = [];
let lastScoreSummary = null;

document.addEventListener('DOMContentLoaded', () => {
    checkAuthState();
    loadChapters();
    loadTargets();
    renderContinueSection();
    renderExamGrid();
    renderTestimonials();
    maybeShowCommunityPopup();
});

function showAuthView() {
    document.getElementById('authView').classList.add('active');
    document.getElementById('dashboardView').classList.remove('active');
}

function showDashboardView() {
    document.getElementById('authView').classList.remove('active');
    document.getElementById('dashboardView').classList.add('active');
    updateSigninButton();
}

function updateSigninButton() {
    const signedIn = !!(currentUser && currentUser.email);
    document.getElementById('signinBtn').textContent = signedIn
        ? (currentUser.role === 'admin' ? 'Admin' : 'Sign Out')
        : 'Sign In';
    document.getElementById('guestBackBtn').classList.add('hidden');
}

function checkAuthState() {
    // Everyone lands on Home; the sign-in screen is only shown on demand.
    showDashboardView();
    const activeTab = document.querySelector('.tab-content.active');
    if (!activeTab) switchTab('home');
}

function handleSigninClick() {
    if (currentUser && currentUser.email) handleLogout();
    else openAuthScreen('');
}

function openAuthScreen(message) {
    switchView('authView');
    document.getElementById('authHint').textContent = message || 'Sign in to continue your preparation.';
    document.getElementById('guestBackBtn').classList.toggle('hidden', !message);
}

function continueAsGuest() {
    showDashboardView();
    switchTab('home');
}

function switchView(viewId) {
    document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));
    document.getElementById(viewId).classList.add('active');
}

function switchTab(tabName) {
    if (tabName === 'admin' && (!currentUser || currentUser.role !== 'admin')) {
        openAuthScreen('Admin access only. Sign in with the admin account, or continue as guest.');
        return;
    }
    showDashboardView();
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.getElementById('tab-' + tabName).classList.add('active');
    document.querySelectorAll('.nav-tab').forEach(el => el.classList.remove('active'));
    const navBtn = document.getElementById('navtab-' + tabName);
    if (navBtn) navBtn.classList.add('active');
    if (tabName === 'exams') loadChapters();
    if (tabName === 'learning') renderLeaderboard();
    window.scrollTo({ top: 0 });
}

async function handleLogin() {
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    if (!email || !password) return showToast('Please enter both email and password');

    try {
        const res = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        currentUser = await res.json();
    } catch (e) {
        currentUser = { email, role: 'student' };
    }
    localStorage.setItem('cpo_user', JSON.stringify(currentUser));
    showToast(currentUser.role === 'admin' ? 'Welcome, Admin' : 'Signed in successfully');
    switchTab(currentUser.role === 'admin' ? 'admin' : 'home');
}

function handleLogout() {
    localStorage.removeItem('cpo_user');
    currentUser = null;
    showToast('Signed out');
    continueAsGuest();
}

// ================= HOME SECTIONS =================

function renderContinueSection() {
    const items = [
        { title: 'SSC CPO Paper-1 Full Mock', meta: 'Last scored 72% • 100 Qs', pct: 72, action: "startDefaultMock('Math', 'Full Mock')" },
        { title: 'Quantitative Aptitude Drill', meta: '8 of 25 questions done', pct: 32, action: "startDefaultMock('Math', 'Quant Drill')" },
        { title: 'Reasoning: Series Practice', meta: 'Last scored 85%', pct: 85, action: "startDefaultMock('Reasoning', 'Series Set')" }
    ];
    document.getElementById('continueContainer').innerHTML = items.map(it => `
        <div class="resume-card">
            <h4>${it.title}</h4>
            <div class="rc-meta">${it.meta}</div>
            <div class="progress-track"><div class="progress-fill" style="width: ${it.pct}%"></div></div>
            <button class="resume-btn" onclick="${it.action}">Resume</button>
        </div>`).join('');
}

const EXAM_CARDS = [
    { icon: '🚓', title: 'SSC CPO Paper-1', desc: 'Full syllabus CBT pattern', tag: 'Tier-1 Live', action: "switchTab('exams')" },
    { icon: '📄', title: 'SSC CPO Paper-2', desc: 'English & comprehension focus', tag: 'New Batches', action: "switchTab('exams')" },
    { icon: '➗', title: 'Quantitative Aptitude', desc: 'Arithmetic & advanced maths', tag: '', action: "startDefaultMock('Math', 'Quant')" },
    { icon: '🧩', title: 'General Intelligence & Reasoning', desc: 'Verbal & non-verbal drills', tag: '', action: "startDefaultMock('Reasoning', 'Reasoning')" },
    { icon: '🌏', title: 'General Knowledge', desc: 'History, polity, geography, science', tag: '', action: "startDefaultMock('GKGS', 'GK')" },
    { icon: '📘', title: 'English Comprehension', desc: 'Grammar, vocab, cloze tests', tag: '', action: "startDefaultMock('English', 'English')" }
];

function renderExamGrid() {
    document.getElementById('examGrid').innerHTML = EXAM_CARDS.map(c => `
        <div class="exam-card" onclick="${c.action}">
            <div class="exam-icon">${c.icon}</div>
            <h4>${c.title}</h4>
            <p>${c.desc}</p>
            ${c.tag ? `<span class="green-badge">${c.tag}</span>` : ''}
        </div>`).join('');
    document.getElementById('exploreSubjectGrid').innerHTML = EXAM_CARDS.slice(2).map(c => `
        <div class="exam-card" onclick="${c.action}">
            <div class="exam-icon">${c.icon}</div>
            <h4>${c.title}</h4>
            <p>${c.desc}</p>
        </div>`).join('');
}

const TESTIMONIALS = [
    { name: 'Rahul Choudhary', role: 'SSC CPO 2025 • AIR 87', quote: 'The full-length mocks matched the real CBT interface exactly. Video solutions after every test changed how I revised.' },
    { name: 'Priya Sharma', role: 'Delhi Police SI • Selected', quote: 'Chapter-wise drills helped me fix my weakest topics in weeks. The daily targets kept me consistent till selection.' },
    { name: 'Amit Verma', role: 'SSC CPO 2024 • AIR 212', quote: 'Bilingual questions and the question palette made practice feel like the real exam hall. Best platform I used.' }
];

function renderTestimonials() {
    document.getElementById('testimonialContainer').innerHTML = TESTIMONIALS.map(t => `
        <div class="resume-card testimonial">
            <div class="t-name">${t.name}</div>
            <div class="t-role">${t.role}</div>
            <div class="t-quote">"${t.quote}"</div>
        </div>`).join('');
}

// ================= COMMUNITY POPUP =================

function maybeShowCommunityPopup() {
    if (localStorage.getItem('sk_community_dismissed')) return;
    setTimeout(() => document.getElementById('communityModal').classList.remove('hidden'), 4000);
}

function dismissCommunityPopup() {
    document.getElementById('communityModal').classList.add('hidden');
    localStorage.setItem('sk_community_dismissed', '1');
}

function communityAction(source) {
    if (source === 'youtube') window.open('https://www.youtube.com', '_blank');
    if (source === 'whatsapp') window.open('https://www.whatsapp.com', '_blank');
    dismissCommunityPopup();
}

// ================= EXAMS TAB =================

async function loadChapters() {
    try {
        const res = await fetch('/api/mocks');
        if (res.ok) serverCustomMocks = await res.json();
    } catch (e) {
        serverCustomMocks = [];
    }

    const defaultChapters = {
        'Math': ['Number System', 'Percentage', 'Profit & Loss', 'Discount', 'Ratio & Proportion', 'Averages', 'Algebra', 'Geometry', 'Mensuration', 'Trigonometry'],
        'Reasoning': ['Analogy', 'Coding-Decoding', 'Series', 'Blood Relations', 'Direction', 'Syllogism', 'Clock & Calendar'],
        'GKGS': ['Ancient History', 'Medieval & Modern History', 'Indian Polity', 'Indian & World Geography', 'Economy', 'Physics, Chemistry, Biology', 'Static GK & Current Affairs'],
        'English': ['Grammar Parts of Speech', 'Subject-Verb Agreement', 'Vocabulary (Synonyms/Antonyms, OWS)', 'Reading Comprehension & Cloze Test']
    };

    let html = '';
    for (const sec in defaultChapters) {
        html += `<div class="section-heading">${sec} Section</div>`;
        defaultChapters[sec].forEach(chap => {
            html += `
                <div class="chapter-card">
                    <div class="chapter-info">
                        <h4>${chap}</h4>
                        <div class="c-meta">Chapter Mock • Bilingual • PYQ tagged</div>
                    </div>
                    <button class="start-btn" onclick="startDefaultMock('${sec}', '${chap}')">Start</button>
                </div>`;
        });
        const matched = serverCustomMocks.filter(m => m.section === sec);
        if (matched.length) {
            html += `<div class="section-heading">Uploaded Mocks — ${sec}</div>`;
            matched.forEach(m => {
                const qCount = m.questions ? m.questions.length : 0;
                html += `
                    <div class="chapter-card custom-mock">
                        <div class="chapter-info">
                            <h4>${m.title}</h4>
                            <div class="c-meta">Uploaded Mock • ${qCount} Questions</div>
                        </div>
                        <button class="start-btn" onclick="startCustomMock('${m.id}')">Start</button>
                    </div>`;
            });
        }
    }
    document.getElementById('chapterContainer').innerHTML = html;
}

// ================= QUESTION BANK HELPERS =================
// sectionWiseQuestions (questions.js) keys: Maths, English, GK, Reasoning

function questionsFromBank(sectionKey, chapter) {
    const bankKey = { Math: 'Maths', Reasoning: 'Reasoning', GKGS: 'GK', English: 'English' }[sectionKey] || sectionKey;
    const bank = (typeof sectionWiseQuestions !== 'undefined' && sectionWiseQuestions[bankKey]) || [];
    return bank.map(q => ({
        id: q.id,
        en: { q: q.question, options: q.options, ans: q.correctAnswer, exp: q.explanation + (q.shortTrick ? ' | Trick: ' + q.shortTrick : '') },
        hi: { q: q.question, options: q.options, ans: q.correctAnswer, exp: q.explanation },
        pyq: 'SSC CPO Exam'
    }));
}

function startDefaultMock(section, chapter) {
    const bankQs = questionsFromBank(section, chapter);
    if (bankQs.length) {
        activeQuestions = bankQs;
    } else {
        activeQuestions = [];
        for (let i = 1; i <= 5; i++) {
            activeQuestions.push({
                id: i,
                en: {
                    q: `[${chapter}] Sample Question ${i} for SSC CPO Exam?`,
                    options: ['Option A (Correct)', 'Option B', 'Option C', 'Option D'],
                    ans: 0,
                    exp: `Detailed explanation for Question ${i}: The correct choice is Option A based on standard guidelines.`
                },
                hi: {
                    q: `[${chapter}] एसएससी सीपीओ परीक्षा के लिए नमूना प्रश्न ${i}?`,
                    options: ['विकल्प ए (सही)', 'विकल्प बी', 'विकल्प सी', 'विकल्प डी'],
                    ans: 0,
                    exp: `प्रश्न ${i} के लिए विस्तृत स्पष्टीकरण: मानक दिशानिर्देशों के अनुसार विकल्प ए सही है।`
                },
                pyq: 'SSC CPO Tier-1'
            });
        }
    }
    launchCBTWorkspace(`${section} — ${chapter}`);
}

function startCustomMock(mockId) {
    const mock = serverCustomMocks.find(m => m.id == mockId);
    if (!mock) return showToast('Mock test not found');
    activeQuestions = mock.questions;
    launchCBTWorkspace(mock.title);
}

// ================= CBT ENGINE =================

function launchCBTWorkspace(titleText) {
    currentQIndex = 0;
    userResponses = {};
    questionStatus = {};
    questionTimes = {};
    activeQuestions.forEach((_, idx) => {
        questionStatus[idx] = 'not-visited';
        questionTimes[idx] = 0;
    });
    switchView('cbtWorkspaceView');
    document.getElementById('cbtTestTitle').innerText = titleText;
    startGlobalTimer();
    renderQuestion();
    renderPalette();
}

function startGlobalTimer() {
    globalTimerSeconds = 0;
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        globalTimerSeconds++;
        document.getElementById('globalTimer').innerText =
            '⏱ ' + formatTime(globalTimerSeconds);
    }, 1000);

    if (qTimerInterval) clearInterval(qTimerInterval);
    qTimerInterval = setInterval(() => {
        if (questionTimes[currentQIndex] !== undefined) questionTimes[currentQIndex]++;
    }, 1000);
}

function formatTime(total) {
    const m = String(Math.floor(total / 60)).padStart(2, '0');
    const s = String(total % 60).padStart(2, '0');
    return `${m}:${s}`;
}

function toggleLanguage() {
    currentLang = currentLang === 'en' ? 'hi' : 'en';
    document.getElementById('langLabel').innerText = currentLang === 'en' ? 'EN' : 'HI';
    showToast('Language: ' + currentLang.toUpperCase());
    if (document.getElementById('cbtWorkspaceView').classList.contains('active')) renderQuestion();
}

function renderQuestion() {
    if (questionStatus[currentQIndex] === 'not-visited') questionStatus[currentQIndex] = 'not-answered';
    const q = activeQuestions[currentQIndex];
    const qData = q[currentLang];
    const isReview = document.getElementById('cbtTestTitle').innerText.includes('Review');

    let html = `
        <span class="pyq-badge">📌 PYQ: ${q.pyq || 'SSC CPO Exam'}</span>
        <div class="q-meta">
            <span>Question ${currentQIndex + 1} of ${activeQuestions.length}</span>
            <span>⏱ ${questionTimes[currentQIndex] || 0}s on this Q</span>
        </div>
        <div class="question-text">${currentQIndex + 1}. ${qData.q}</div>
        <div class="options-group">`;

    qData.options.forEach((opt, oIdx) => {
        let cls = 'option-label';
        if (isReview) {
            if (oIdx === qData.ans) cls += ' correct-opt';
            else if (oIdx === userResponses[currentQIndex]) cls += ' wrong-opt';
        }
        const checked = userResponses[currentQIndex] === oIdx && !isReview ? 'checked' : '';
        html += `
            <label class="${cls}">
                <input type="radio" name="qOpt" value="${oIdx}" ${checked} ${isReview ? 'disabled' : ''} onchange="selectOption(${oIdx})">
                ${String.fromCharCode(65 + oIdx)}. ${opt}
            </label>`;
    });

    html += '</div>';

    if (isReview) {
        html += `
            <div class="explanation-box"><strong>Explanation:</strong> ${qData.exp}</div>`;
        if (q.en.exp.includes('Trick:')) {
            html += `
            <div class="trick-box"><strong>⚡ Short Trick:</strong> ${q.en.exp.split('Trick: ')[1]}</div>`;
        }
    }

    document.getElementById('questionContainer').innerHTML = html;
    renderPalette();
}

function selectOption(oIdx) {
    userResponses[currentQIndex] = oIdx;
    questionStatus[currentQIndex] = 'answered';
    renderPalette();
}

function nextQuestion() {
    if (currentQIndex < activeQuestions.length - 1) { currentQIndex++; renderQuestion(); }
}

function prevQuestion() {
    if (currentQIndex > 0) { currentQIndex--; renderQuestion(); }
}

function markForReview() {
    questionStatus[currentQIndex] = 'marked';
    nextQuestion();
}

function jumpToQuestion(idx) {
    currentQIndex = idx;
    renderQuestion();
}

function renderPalette() {
    let html = '';
    activeQuestions.forEach((_, idx) => {
        let cls = 'status-not-visited';
        if (questionStatus[idx] === 'answered') cls = 'status-answered';
        else if (questionStatus[idx] === 'marked') cls = 'status-marked';
        else if (questionStatus[idx] === 'not-answered') cls = 'status-not-answered';
        if (idx === currentQIndex) cls += ' current';
        html += `<button class="palette-btn ${cls}" onclick="jumpToQuestion(${idx})">${idx + 1}</button>`;
    });
    document.getElementById('questionPalette').innerHTML = html;
}

function submitTest() {
    if (!confirm('Are you sure you want to submit the test?')) return;
    clearInterval(timerInterval);
    clearInterval(qTimerInterval);

    let correct = 0, incorrect = 0, unattempted = 0;
    activeQuestions.forEach((q, idx) => {
        const userAns = userResponses[idx];
        if (userAns === undefined) unattempted++;
        else if (userAns === q.en.ans) correct++;
        else incorrect++;
    });

    const percentage = ((correct / activeQuestions.length) * 100).toFixed(2);
    lastScoreSummary = {
        correct, incorrect, unattempted,
        time: formatTime(globalTimerSeconds),
        percentage,
        name: document.getElementById('cbtTestTitle').innerText
    };
    saveAttemptToHistory(lastScoreSummary);

    switchView('scorecardView');
    document.getElementById('scoreTestName').innerText = lastScoreSummary.name;
    document.getElementById('scoreRing').style.setProperty('--score', percentage + '%');
    document.getElementById('ringVal').innerText = percentage + '%';
    document.getElementById('scorecardDetails').innerHTML = `
        <div class="score-row"><span>Correct Answers</span><b class="v-correct">${correct}</b></div>
        <div class="score-row"><span>Incorrect Answers</span><b class="v-wrong">${incorrect}</b></div>
        <div class="score-row"><span>Unattempted</span><b class="v-skip">${unattempted}</b></div>
        <div class="score-row"><span>Time Taken</span><b class="v-time">${lastScoreSummary.time}</b></div>`;
}

function saveAttemptToHistory(summary) {
    const history = JSON.parse(localStorage.getItem('sk_attempts') || '[]');
    history.push({ ...summary, at: new Date().toISOString() });
    localStorage.setItem('sk_attempts', JSON.stringify(history));
}

function renderLeaderboard() {
    const history = JSON.parse(localStorage.getItem('sk_attempts') || '[]');
    const box = document.getElementById('leaderboardBox');
    if (!history.length) {
        box.innerHTML = '<div class="empty-state"><div class="e-icon">🏆</div>Attempt a mock test to see your scores here.</div>';
        return;
    }
    box.innerHTML = history.slice().reverse().slice(0, 8).map(a => `
        <div class="score-row" style="margin-bottom: 8px;">
            <span>${a.name}</span>
            <b class="v-correct">${a.percentage}%</b>
        </div>`).join('');
}

function openSolutionReview() {
    currentQIndex = 0;
    switchView('cbtWorkspaceView');
    document.getElementById('cbtTestTitle').innerText = 'Detailed Solutions & Review Mode';
    renderQuestion();
}

// ================= LEARNING: CHALLENGES & DOUBTS =================

function setChallengeDays(days) {
    renderAttendance(days);
}

function renderAttendance(days) {
    let html = '';
    for (let i = 1; i <= days; i++) {
        html += `<div class="day-btn day-unmarked" onclick="toggleAttendance(this)">D${i}</div>`;
    }
    document.getElementById('attendanceGrid').innerHTML = html;
}

function toggleAttendance(el) {
    if (el.classList.contains('day-unmarked')) {
        el.classList.remove('day-unmarked'); el.classList.add('day-present');
    } else if (el.classList.contains('day-present')) {
        el.classList.remove('day-present'); el.classList.add('day-absent');
    } else {
        el.classList.remove('day-absent'); el.classList.add('day-unmarked');
    }
}

function solveDoubt() {
    const text = document.getElementById('doubtText').value.trim();
    if (!text) return showToast('Type your doubt first');
    document.getElementById('doubtResult').innerHTML = `
        <div class="doubt-result">
            <strong>AI Answer:</strong> Analyzing your query "${text}"... Solution: Correct approach based on SSC CPO standards.
        </div>`;
}

// ================= ADMIN =================

async function postAdminTarget() {
    const text = document.getElementById('adminTargetInput').value.trim();
    if (!text) return showToast('Write a target first');
    const res = await fetch('/api/admin/target', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
    });
    const data = await res.json();
    if (data.success) {
        document.getElementById('adminTargetInput').value = '';
        showToast('Target published');
        loadTargets();
    }
}

async function loadTargets() {
    try {
        const res = await fetch('/api/targets');
        if (!res.ok) return;
        const data = await res.json();
        if (data.current) {
            document.getElementById('currentTargetBox').innerHTML = `
                <div class="card target-current">
                    <div class="section-title" style="font-size: 14px;">📢 ${data.current.text}</div>
                    <div class="t-date">Published ${data.current.date}</div>
                </div>`;
        }
    } catch (e) { /* server target unavailable */ }
}

async function uploadMock() {
    const section = document.getElementById('mockSection').value;
    const title = document.getElementById('mockTitle').value || 'Uploaded Mock Test';
    const fileInput = document.getElementById('mockFile');

    const formData = new FormData();
    formData.append('section', section);
    formData.append('title', title);
    if (fileInput.files[0]) formData.append('file', fileInput.files[0]);

    const res = await fetch('/api/admin/upload-mock', { method: 'POST', body: formData });
    const data = await res.json();
    if (data.success) {
        showToast(`Mock "${title}" uploaded and converted`);
        loadChapters();
        switchTab('exams');
    } else {
        showToast('Upload failed. Try again.');
    }
}

// ================= TOAST =================

let toastTimeout = null;
function showToast(msg) {
    let t = document.querySelector('.toast');
    if (!t) {
        t = document.createElement('div');
        t.className = 'toast';
        document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.display = 'block';
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => { t.style.display = 'none'; }, 2600);
}
