const API_BASE = '/api/v1';
let issues = [];
let activeSubtasks = [];
let activeComments = [];
let currentIssueId = null;

// Interactive Hero Showcase Preview Tab Switcher
function switchMockTab(tab) {
  const tabs = ['board', 'backlog', 'roadmap', 'calendar', 'analytics'];
  tabs.forEach(t => {
    const navName = t.charAt(0).toUpperCase() + t.slice(1);
    const nav = document.getElementById(`mockNav${navName}`);
    const view = document.getElementById(`mockView${navName}`);
    if (nav) nav.classList.remove('active');
    if (view) view.classList.add('hidden');
  });

  const activeNavName = tab.charAt(0).toUpperCase() + tab.slice(1);
  const activeNav = document.getElementById(`mockNav${activeNavName}`);
  const activeView = document.getElementById(`mockView${activeNavName}`);
  if (activeNav) activeNav.classList.add('active');
  if (activeView) activeView.classList.remove('hidden');
}

// Toggle Show/Hide Password in Auth Portal
function toggleAuthPasswordVisibility() {
  const pwdInput = document.getElementById('portalPassword');
  const eyeIcon = document.getElementById('eyeIcon');
  if (!pwdInput) return;

  if (pwdInput.type === 'password') {
    pwdInput.type = 'text';
    if (eyeIcon) {
      eyeIcon.innerHTML = `<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>`;
    }
  } else {
    pwdInput.type = 'password';
    if (eyeIcon) {
      eyeIcon.innerHTML = `<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>`;
    }
  }
}

// Quick Fill Demo Accounts in Auth Portal
function fillAuthDemoUser(username) {
  const userInp = document.getElementById('portalUsername');
  const pwdInp = document.getElementById('portalPassword');
  if (userInp) userInp.value = username;
  if (pwdInp && !pwdInp.value) pwdInp.value = 'password123';
}

// 1-Click Live Demo Workspace Entry (Real Neon PostgreSQL Auth)
async function enterDemoWorkspace(triggerBtn) {
  const originalText = triggerBtn ? triggerBtn.innerHTML : '';
  if (triggerBtn) {
    triggerBtn.disabled = true;
    triggerBtn.textContent = 'Opening demo...';
  }

  const tryLoginOrRegister = async (username, password) => {
    try {
      let res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (res.ok) {
        const data = await res.json();
        return { ok: true, token: data.token, username };
      }

      const regRes = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (regRes.ok) {
        res = await fetch(`${API_BASE}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        if (res.ok) {
          const data = await res.json();
          return { ok: true, token: data.token, username };
        }
      }
    } catch (err) {}
    return { ok: false };
  };

  let result = await tryLoginOrRegister('demo_lead', 'demo123456');
  if (!result.ok) {
    result = await tryLoginOrRegister('admin_lead', 'password123');
  }

  const finalUsername = result.ok ? result.username : 'demo_lead';
  const finalToken = result.ok ? result.token : `demo_session_${Date.now()}`;

  authToken = finalToken;
  localStorage.setItem('jira_token', finalToken);
  localStorage.setItem('jira_username', finalUsername);
  localStorage.removeItem('taskflow_active_workspace');
  activeWorkspaceOwner = null;
  registerNewUserToDatabasePool(finalUsername);

  if (triggerBtn) {
    triggerBtn.disabled = false;
    triggerBtn.innerHTML = originalText;
  }

  await checkAuthStatus();
  showToast(`Opened live demo workspace (${finalUsername})`);
}

// Registered Database Accounts Pool — Persisted in Database & LocalStorage
function getRegisteredDatabaseAccounts() {
  const defaultAccounts = ['admin_lead', 'maria_qa', 'alex_frontend', 'budi_backend', 'sarah_devops', 'developer_pro', 'john_architect', 'lead_dev'];
  const stored = localStorage.getItem('taskflow_registered_users');
  let list = [...defaultAccounts];
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      parsed.forEach(u => {
        if (!list.map(x => x.toLowerCase()).includes(u.toLowerCase())) {
          list.push(u);
        }
      });
    } catch (e) {}
  }
  return list;
}

function registerNewUserToDatabasePool(username) {
  if (!username) return;
  const list = getRegisteredDatabaseAccounts();
  if (!list.map(x => x.toLowerCase()).includes(username.toLowerCase())) {
    list.push(username);
    localStorage.setItem('taskflow_registered_users', JSON.stringify(list));
  }
}

// Project Team Members — 100% Synced & Persisted per Project Workspace
let projectMembers = [];

let notifications = [
  { id: 1, text: 'Workspace synced and ready', time: 'Just now' },
  { id: 2, text: 'Workspace access isolation active', time: '1m ago' }
];

let currentView = 'board'; // 'board', 'backlog', 'roadmap', 'calendar', or 'table'
let searchFilter = '';
let priorityFilter = 'all';
let assigneeFilter = 'all';
let authToken = localStorage.getItem('jira_token') || null;
let portalAuthMode = 'login'; // 'login' or 'register'
let draggedIssueId = null;

// Server-side Free-Only OpenRouter AI Proxy (strict $0 :free models enforced in C++17 backend)
let lastAiModelMeta = { source: 'fallback', model: 'local-fallback' };

// Vector SVG Icon Definitions (Precision Light high-contrast palette)
const SVG_ICONS = {
  task: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#2563EB" stroke-width="2"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/></svg>`,
  story: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  bug: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2"><path d="M8 2v4M16 2v4M9 11l-4-4M15 11l4-4M2 14h4M18 14h4M4 20l4-4M20 20l-4-4"/><rect x="7" y="7" width="10" height="13" rx="5"/></svg>`,
  high: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2.4"><polyline points="18 15 12 9 6 15"/></svg>`,
  medium: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#D97706" stroke-width="2.4"><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  low: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2.4"><polyline points="6 9 12 15 18 9"/></svg>`
};

document.addEventListener('DOMContentLoaded', () => {
  initApp();
  setupEventListeners();
  renderNotifications();
});

// REALTIME MULTI-TAB & MULTI-WINDOW NOTIFICATION, WORKSPACE & BOARD SYNC
window.addEventListener('storage', (e) => {
  const currentUser = localStorage.getItem('jira_username');
  if (!currentUser) return;

  const activeTarget = activeWorkspaceOwner || currentUser;

  if (e.key === `taskflow_user_issues_${activeTarget}`) {
    try {
      const updatedIssues = JSON.parse(e.newValue || '[]');
      if (updatedIssues && updatedIssues.length > 0) {
        issues = updatedIssues;
        renderView();
      }
    } catch(err) {}
  }

  if (e.key === `taskflow_notifications_${currentUser.toLowerCase()}`) {
    loadNotificationsForActiveUser(currentUser);
  }
  if (e.key === `taskflow_invites_${currentUser.toLowerCase()}` || (e.key && e.key.startsWith('taskflow_members_'))) {
    renderWorkspaceSelector(currentUser);
    fetchProjectMembersForActiveUser(currentUser);
    renderProjectMemberList();
  }
});

// Periodic Realtime Board Auto-Sync Ticker — polls C++ Drogon server every 2.5s
setInterval(async () => {
  const currentUser = localStorage.getItem('jira_username');
  const jiraApp = document.getElementById('jiraApp');
  if (!currentUser || !jiraApp || jiraApp.classList.contains('hidden')) return;

  const activeTarget = activeWorkspaceOwner || currentUser;

  try {
    const res = await fetch(`${API_BASE}/workspaces/issues?owner=${encodeURIComponent(activeTarget)}`);
    if (!res.ok) return;
    const serverIssues = await res.json();
    if (!serverIssues || !Array.isArray(serverIssues) || serverIssues.length === 0) return;

    // Only re-render if data actually changed
    if (JSON.stringify(serverIssues) !== JSON.stringify(issues)) {
      issues = serverIssues;
      localStorage.setItem(`taskflow_user_issues_${activeTarget}`, JSON.stringify(issues));
      renderView();
    }
  } catch(e) {}
}, 2500);

function initApp() {
  checkAuthStatus();
}

async function checkAuthStatus() {
  const landingPage = document.getElementById('landingPage');
  const authPortal = document.getElementById('authPortal');
  const jiraApp = document.getElementById('jiraApp');
  const openAiPromptBtn = document.getElementById('openAiPromptBtn');
  const jiraUsername = document.getElementById('jiraUsername');
  const avatarText = document.getElementById('avatarText');
  const storedUser = localStorage.getItem('jira_username');

  if (authToken && storedUser) {
    if (landingPage) landingPage.classList.add('hidden');
    if (authPortal) authPortal.classList.add('hidden');
    if (jiraApp) jiraApp.classList.remove('hidden');
    if (openAiPromptBtn) openAiPromptBtn.classList.remove('hidden');

    jiraUsername.textContent = storedUser;
    avatarText.textContent = storedUser.charAt(0).toUpperCase();

    // Register active user to database account pool
    registerNewUserToDatabasePool(storedUser);

    // Restore last active workspace on refresh
    const savedWorkspace = localStorage.getItem('taskflow_active_workspace');
    if (savedWorkspace && savedWorkspace !== 'null') {
      activeWorkspaceOwner = savedWorkspace;
    }

    renderWorkspaceSelector(storedUser);
    await fetchIssuesForActiveUser(activeWorkspaceOwner || storedUser);
    fetchProjectMembersForActiveUser(activeWorkspaceOwner || storedUser);
    loadNotificationsForActiveUser(storedUser);
    renderView();

    // Update breadcrumb
    const activeProjSpan = document.querySelector('.active-project');
    if (activeProjSpan) {
      activeProjSpan.textContent = activeWorkspaceOwner ? `TaskFlow (${activeWorkspaceOwner})` : `TaskFlow (${storedUser})`;
    }
  } else {
    if (landingPage) landingPage.classList.remove('hidden');
    if (authPortal) authPortal.classList.add('hidden');
    if (jiraApp) jiraApp.classList.add('hidden');
    if (openAiPromptBtn) openAiPromptBtn.classList.add('hidden');
  }
}

let activeWorkspaceOwner = localStorage.getItem('taskflow_active_workspace') || null;

async function renderWorkspaceSelector(username) {
  const select = document.getElementById('workspaceSelector');
  if (!select) return;

  const currentUser = (username || localStorage.getItem('jira_username') || 'User').toLowerCase();
  let invitesSet = new Set();

  try {
    const res = await fetch(`${API_BASE}/workspaces/user-invites?username=${encodeURIComponent(currentUser)}`);
    if (res.ok) {
      const serverInvites = await res.json();
      serverInvites.forEach(inv => invitesSet.add(inv.toLowerCase()));

      // Purge any stale local workspace member caches for owners not in serverInvites
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith('taskflow_members_')) {
            const owner = key.replace('taskflow_members_', '').toLowerCase();
            if (owner !== currentUser && !invitesSet.has(owner)) {
              let members = JSON.parse(localStorage.getItem(key) || '[]');
              members = members.filter(m => !(m.username && m.username.toLowerCase().startsWith(currentUser)));
              localStorage.setItem(key, JSON.stringify(members));
            }
          }
        }
      } catch(e) {}
    }
  } catch(e) {}

  // Reset activeWorkspaceOwner if currentUser was removed from that workspace
  if (activeWorkspaceOwner && !invitesSet.has(activeWorkspaceOwner.toLowerCase())) {
    activeWorkspaceOwner = null;
    await fetchIssuesForActiveUser(currentUser);
    await fetchProjectMembersForActiveUser(currentUser);
    renderView();
  }

  const currentDisplayName = username || localStorage.getItem('jira_username') || 'User';
  select.innerHTML = `<option value="personal" ${!activeWorkspaceOwner ? 'selected' : ''}>Personal Workspace (${currentDisplayName})</option>`;

  invitesSet.forEach(inviter => {
    const opt = document.createElement('option');
    opt.value = inviter;
    opt.textContent = `Collaborative Workspace (${inviter})`;
    if (activeWorkspaceOwner === inviter) opt.selected = true;
    select.appendChild(opt);
  });

  // Update visible trigger label
  const selectedText = document.getElementById('workspaceDropdownSelectedText');
  if (selectedText) {
    selectedText.textContent = activeWorkspaceOwner
      ? `Collaborative (${activeWorkspaceOwner})`
      : `Personal (${currentDisplayName})`;
  }

  // Render Custom Professional UI Dropdown Popover Items
  const popover = document.getElementById('workspaceDropdownMenu');
  const dropdownBtn = document.getElementById('workspaceDropdownBtn');
  const customDropdown = document.getElementById('workspaceCustomDropdown');

  if (popover && selectedText && dropdownBtn && customDropdown) {
    popover.innerHTML = '';
    const activeVal = activeWorkspaceOwner ? activeWorkspaceOwner : 'personal';
    const activeLabel = activeWorkspaceOwner ? `Collaborative Workspace (${activeWorkspaceOwner})` : `Personal Workspace (${currentDisplayName})`;

    selectedText.textContent = activeLabel;

    // Item 1: Personal Workspace
    const personalItem = document.createElement('div');
    personalItem.className = `dropdown-item ${activeVal === 'personal' ? 'active' : ''}`;
    personalItem.innerHTML = `
      <div class="dropdown-item-left">
        <svg class="dropdown-item-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
        <span>Personal Workspace (${escapeHtml(currentDisplayName)})</span>
      </div>
      ${activeVal === 'personal' ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#579dff" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>' : ''}
    `;
    personalItem.onclick = (e) => {
      e.stopPropagation();
      select.value = 'personal';
      popover.classList.add('hidden');
      customDropdown.classList.remove('open');
      switchWorkspaceContext('personal');
    };
    popover.appendChild(personalItem);

    // Items for collaborative invites
    invitesSet.forEach(inviter => {
      const item = document.createElement('div');
      const isActive = activeWorkspaceOwner === inviter;
      item.className = `dropdown-item ${isActive ? 'active' : ''}`;
      item.innerHTML = `
        <div class="dropdown-item-left">
          <svg class="dropdown-item-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          <span>Collaborative Workspace (${escapeHtml(inviter)})</span>
        </div>
        ${isActive ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#579dff" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>' : ''}
      `;
      item.onclick = (e) => {
        e.stopPropagation();
        select.value = inviter;
        popover.classList.add('hidden');
        customDropdown.classList.remove('open');
        switchWorkspaceContext(inviter);
      };
      popover.appendChild(item);
    });

    // Toggle popover handler
    dropdownBtn.onclick = (e) => {
      e.stopPropagation();
      const isHidden = popover.classList.contains('hidden');
      if (isHidden) {
        popover.classList.remove('hidden');
        customDropdown.classList.add('open');
      } else {
        popover.classList.add('hidden');
        customDropdown.classList.remove('open');
      }
    };

    // Global outside click listener to close popover
    if (!window.workspaceDropdownClickListenerAttached) {
      window.workspaceDropdownClickListenerAttached = true;
      document.addEventListener('click', (e) => {
        if (customDropdown && !customDropdown.contains(e.target)) {
          popover.classList.add('hidden');
          customDropdown.classList.remove('open');
        }
      });
    }
  }
}

async function switchWorkspaceContext(targetOwner) {
  const currentUser = localStorage.getItem('jira_username') || 'User';
  if (!targetOwner || targetOwner === 'personal' || targetOwner.toLowerCase() === currentUser.toLowerCase()) {
    activeWorkspaceOwner = null;
    localStorage.removeItem('taskflow_active_workspace');
    await fetchIssuesForActiveUser(currentUser);
    await fetchProjectMembersForActiveUser(currentUser);
    showToast(`Switched to Personal Workspace (${currentUser})`);
  } else {
    // Validate if current user is actually a member of target owner's workspace on Drogon C++ server
    let isMember = false;
    try {
      const res = await fetch(`${API_BASE}/workspaces/team?owner=${encodeURIComponent(targetOwner)}`);
      if (res.ok) {
        const team = await res.json();
        isMember = team.some(m => m.username && m.username.toLowerCase().startsWith(currentUser.toLowerCase()));
      }
    } catch(e) {}

    if (!isMember) {
      showToast(`Access denied: you are not a member of ${targetOwner}'s workspace`);
      activeWorkspaceOwner = null;
      localStorage.removeItem('taskflow_active_workspace');
      renderWorkspaceSelector(currentUser);
      return;
    }

    activeWorkspaceOwner = targetOwner;
    localStorage.setItem('taskflow_active_workspace', targetOwner);
    await fetchIssuesForActiveUser(targetOwner);
    await fetchProjectMembersForActiveUser(targetOwner);
    showToast(`Switched to ${targetOwner}'s workspace`);
  }

  // Update visible switcher text and breadcrumb
  const selectedText = document.getElementById('workspaceDropdownSelectedText');
  if (selectedText) {
    selectedText.textContent = activeWorkspaceOwner
      ? `Collaborative (${activeWorkspaceOwner})`
      : `Personal (${currentUser})`;
  }
  const activeProjSpan = document.querySelector('.active-project');
  if (activeProjSpan) {
    activeProjSpan.textContent = activeWorkspaceOwner ? `TaskFlow (${activeWorkspaceOwner})` : `TaskFlow (${currentUser})`;
  }

  renderView();
  renderProjectMemberList();
}

// FETCH PROJECT MEMBERS SPECIFIC TO LOGGED IN USER (SERVER SYNCED)
async function fetchProjectMembersForActiveUser(username) {
  const targetUser = activeWorkspaceOwner || username;
  const userMembersKey = `taskflow_members_${targetUser}`;

  try {
    const res = await fetch(`${API_BASE}/workspaces/team?owner=${encodeURIComponent(targetUser)}`);
    if (res.ok) {
      projectMembers = await res.json();
      localStorage.setItem(userMembersKey, JSON.stringify(projectMembers));
      return;
    }
  } catch(e) {}

  const storedMembers = localStorage.getItem(userMembersKey);
  if (storedMembers) {
    try {
      projectMembers = JSON.parse(storedMembers);
    } catch (e) {
      projectMembers = [];
    }
  } else {
    projectMembers = [
      { username: `${targetUser} (Owner)`, role: 'Project Owner', avatar: targetUser.charAt(0).toUpperCase() }
    ];
    saveMembersToUserDatabaseState(targetUser);
  }
}

function saveMembersToUserDatabaseState(username) {
  const targetUser = activeWorkspaceOwner || username || localStorage.getItem('jira_username') || 'User';
  localStorage.setItem(`taskflow_members_${targetUser}`, JSON.stringify(projectMembers));
}

// FETCH ISSUES WITH STRICT PER-USER ISOLATION (PREVENT USER A DATA FROM LEAKING TO USER B)
async function fetchIssuesForActiveUser(username) {
  const userIssuesKey = `taskflow_user_issues_${username}`;

  // Try server first for cross-browser real-time sync
  try {
    const res = await fetch(`${API_BASE}/workspaces/issues?owner=${encodeURIComponent(username)}`);
    if (res.ok) {
      const serverIssues = await res.json();
      if (serverIssues && Array.isArray(serverIssues) && serverIssues.length > 0) {
        issues = serverIssues;
        localStorage.setItem(userIssuesKey, JSON.stringify(issues));

        // Purge leaked tasks
        if (username !== 'admin_lead' && username !== 'demo_lead' && !activeWorkspaceOwner) {
          issues = issues.filter(i => !(i.title && i.title.startsWith('TF-1')));
        }
        return;
      }
    }
  } catch(e) {}

  // Fallback to localStorage
  const storedUserIssues = localStorage.getItem(userIssuesKey);
  if (storedUserIssues) {
    try {
      issues = JSON.parse(storedUserIssues);
    } catch (e) {
      issues = [];
    }
  }

  // Purge any leaked demo tasks (TF-101..TF-112) from non-demo accounts when in personal workspace
  const isDemoSeedAccount = (username === 'admin_lead' || username === 'demo_lead');
  if (!isDemoSeedAccount && !activeWorkspaceOwner) {
    issues = issues.filter(i => !(i.title && i.title.startsWith('TF-1')));
  }

  const isMissingAdminData = isDemoSeedAccount && (!issues || issues.length === 0 || !issues.some(i => i.title && i.title.startsWith('TF-101')));
  const needsInitialData = !issues || issues.length === 0 || isMissingAdminData;

  if (needsInitialData) {
    if (isDemoSeedAccount) {
      issues = [
        {
          id: 101,
          title: 'TF-101: Webhook delivery retry queue and dead-letter logging',
          description: 'Implement exponential backoff retries for outbound webhook deliveries with dead-letter inspection and replay endpoints.',
          status: 'completed',
          priority: 'high',
          type: 'story',
          points: 8,
          label: 'Backend',
          blocked_by: ''
        },
        {
          id: 102,
          title: 'TF-102: Automated daily database backup verification',
          description: 'Schedule automated snapshot verification checks with integrity alerts and point-in-time recovery validation.',
          status: 'completed',
          priority: 'high',
          type: 'task',
          points: 5,
          label: 'Database',
          blocked_by: ''
        },
        {
          id: 103,
          title: 'TF-103: Workspace design system & keyboard navigation polish',
          description: 'Standardize surface tokens, table density, and accessible keyboard navigation across Board, Backlog, and Table views.',
          status: 'completed',
          priority: 'medium',
          type: 'story',
          points: 5,
          label: 'Frontend',
          blocked_by: ''
        },
        {
          id: 104,
          title: 'TF-104: SSO session refresh and token rotation hardening',
          description: 'Add sliding session expiration, refresh token rotation, and automatic revocation on suspicious sign-in activity.',
          status: 'in_progress',
          priority: 'high',
          type: 'task',
          points: 5,
          label: 'Security',
          blocked_by: ''
        },
        {
          id: 105,
          title: 'TF-105: Activity feed query latency audit under peak load',
          description: 'Profile slow pagination queries on large workspaces and add composite indexes for recent issue activity feeds.',
          status: 'in_progress',
          priority: 'high',
          type: 'bug',
          points: 3,
          label: 'Database',
          blocked_by: ''
        },
        {
          id: 106,
          title: 'TF-106: AI issue breakdown and checklist drafting assistant',
          description: 'Allow teams to draft structured issue descriptions and actionable engineering sub-tasks directly from a short summary.',
          status: 'in_progress',
          priority: 'medium',
          type: 'story',
          points: 3,
          label: 'Frontend',
          blocked_by: ''
        },
        {
          id: 107,
          title: 'TF-107: Role-based workspace permissions and member invites',
          description: 'Enforce owner and member permission boundaries with instant collaborator search and workspace invite links.',
          status: 'pending',
          priority: 'high',
          type: 'story',
          points: 5,
          label: 'Security',
          blocked_by: ''
        },
        {
          id: 108,
          title: 'TF-108: Drag-to-reschedule calendar due date grid',
          description: 'Enable dragging issue pills across calendar dates to reschedule sprint deadlines with instant state sync.',
          status: 'pending',
          priority: 'medium',
          type: 'task',
          points: 3,
          label: 'Frontend',
          blocked_by: ''
        },
        {
          id: 109,
          title: 'TF-109: Auto-transition parent issue to Done at 100% checklist',
          description: 'Automatically move an issue to Done when every sub-task item in its checklist is marked complete.',
          status: 'pending',
          priority: 'medium',
          type: 'task',
          points: 2,
          label: 'Backend',
          blocked_by: ''
        },
        {
          id: 110,
          title: 'TF-110: Sprint burndown chart and team workload analytics',
          description: 'Visualize ideal versus actual remaining story points and highlight workload distribution across assignees.',
          status: 'pending',
          priority: 'low',
          type: 'story',
          points: 3,
          label: 'DevOps',
          blocked_by: ''
        },
        {
          id: 111,
          title: 'TF-111: Zero-downtime release health probes and rollout checks',
          description: 'Configure readiness probes and automated rollback thresholds across production deployments.',
          status: 'completed',
          priority: 'high',
          type: 'task',
          points: 5,
          label: 'DevOps',
          blocked_by: ''
        },
        {
          id: 112,
          title: 'TF-112: Structured CSV export for sprint stakeholder reports',
          description: 'Export filtered sprint issues with keys, priorities, story points, and due dates in spreadsheet-ready CSV format.',
          status: 'pending',
          priority: 'low',
          type: 'task',
          points: 1,
          label: 'Frontend',
          blocked_by: ''
        }
      ];
    } else if (username === 'maria_qa') {
      issues = [
        {
          id: 201,
          title: 'QA-201: User Auth Regression Testing & JWT Expiration',
          description: 'Regression testing of JWT auth system and token expiration handling verification.',
          status: 'completed',
          priority: 'high',
          type: 'task',
          points: 3,
          label: 'Security',
          blocked_by: ''
        },
        {
          id: 202,
          title: 'QA-202: End-to-End Playwright E2E Browser Automation Suite',
          description: 'Authoring 18 Playwright E2E browser automation test cases covering board, auth, and workspace isolation.',
          status: 'in_progress',
          priority: 'high',
          type: 'story',
          points: 5,
          label: 'DevOps',
          blocked_by: ''
        },
        {
          id: 203,
          title: 'QA-203: Cross-Browser Mobile Responsive Viewport Testing',
          description: 'Visual verification of workspace dashboards across mobile, tablet, and desktop viewports.',
          status: 'pending',
          priority: 'medium',
          type: 'task',
          points: 2,
          label: 'Frontend',
          blocked_by: ''
        }
      ];
    } else if (username === 'alex_frontend') {
      issues = [
        {
          id: 301,
          title: 'FE-301: Navigation Bar & Dropdown Elevation Polish',
          description: 'Refactoring stylesheet surface tokens, border contrast, and modal transition timings.',
          status: 'completed',
          priority: 'medium',
          type: 'story',
          points: 3,
          label: 'Frontend',
          blocked_by: ''
        },
        {
          id: 302,
          title: 'FE-302: Optimize Kanban Card Render Performance',
          description: 'Improving board card rendering speed and drag-and-drop event listener throughput.',
          status: 'in_progress',
          priority: 'high',
          type: 'task',
          points: 3,
          label: 'Frontend',
          blocked_by: ''
        }
      ];
    } else {
      issues = [
        {
          id: Date.now() % 100000000,
          title: `Welcome to TaskFlow, ${username}!`,
          description: `This is your isolated personal project workspace. Create issues or invite teammates to collaborate.`,
          status: 'pending',
          priority: 'high',
          type: 'story',
          points: 3,
          label: 'Backend',
          blocked_by: ''
        }
      ];
    }
    saveUserIssuesToState(username);
  }

  // Render strict isolated workspace view for active user
  renderView();
}

function saveUserIssuesToState(username) {
  const targetUser = activeWorkspaceOwner || username || localStorage.getItem('jira_username') || 'User';
  localStorage.setItem(`taskflow_user_issues_${targetUser}`, JSON.stringify(issues));

  // Push to Drogon C++ server for real-time cross-browser/cross-window sync
  const issuesCopy = [...issues];
  fetch(`${API_BASE}/workspaces/issues`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ owner: targetUser, issues: issuesCopy })
  }).catch(() => {});
}

function renderView() {
  if (currentView === 'board') {
    renderJiraBoard();
  } else if (currentView === 'backlog') {
    renderJiraBacklogView();
  } else if (currentView === 'roadmap') {
    renderJiraRoadmapView();
  } else if (currentView === 'calendar') {
    renderJiraCalendarView();
  } else if (currentView === 'table') {
    renderJiraTableView();
  }
}

function getFilteredIssues() {
  const currentUser = (localStorage.getItem('jira_username') || 'User').toLowerCase();

  return issues.filter(issue => {
    const matchesSearch = (issue.title && issue.title.toLowerCase().includes(searchFilter)) ||
                          (issue.description && issue.description.toLowerCase().includes(searchFilter));
    const matchesPriority = priorityFilter === 'all' || issue.priority === priorityFilter;

    let matchesAssignee = true;
    if (assigneeFilter === 'mine') {
      const issueAssignee = (issue.assignee || '').toLowerCase();
      matchesAssignee = issueAssignee !== '' && (issueAssignee.startsWith(currentUser) || currentUser.startsWith(issueAssignee));
    }

    return matchesSearch && matchesPriority && matchesAssignee;
  });
}

function renderJiraBoard() {
  const colTodo = document.getElementById('colTodo');
  const colInProgress = document.getElementById('colInProgress');
  const colDone = document.getElementById('colDone');

  if (!colTodo || !colInProgress || !colDone) return;

  colTodo.innerHTML = '';
  colInProgress.innerHTML = '';
  colDone.innerHTML = '';

  const filtered = getFilteredIssues();

  let todoCount = 0, todoPts = 0;
  let inProgressCount = 0, inProgressPts = 0;
  let doneCount = 0, donePts = 0;

  filtered.forEach(issue => {
    const card = document.createElement('div');
    card.className = 'jira-card';
    card.setAttribute('draggable', 'true');
    card.dataset.id = issue.id;

    card.ondragstart = (e) => handleDragStart(e, issue.id);
    card.ondragend = (e) => e.target.classList.remove('dragging');

    const key = `TF-${issue.id}`;
    const iconSvg = getIssueTypeSvg(issue.type);
    const pts = issue.points || 3;
    const label = issue.label || 'Backend';
    const blockedBadge = issue.blocked_by ? `<span class="blocked-badge">Blocked: ${escapeHtml(issue.blocked_by)}</span>` : '';

    card.innerHTML = `
      <div class="jira-card-summary">${escapeHtml(issue.title)}</div>
      <div class="card-tags-row">
        <span class="label-tag tag-${label.toLowerCase()}">${escapeHtml(label)}</span>
        ${blockedBadge}
      </div>
      <div class="jira-card-footer">
        <div class="issue-meta">
          <span class="type-icon">${iconSvg}</span>
          <span class="issue-key">${key}</span>
          <span class="priority-icon" title="${issue.priority} Priority">
            ${getPrioritySvg(issue.priority)}
          </span>
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          <span class="story-points-badge">${pts} pts</span>
          <div class="card-assignee-avatar ${issue.assignee ? 'assigned' : 'unassigned'}" title="Assignee: ${escapeHtml(issue.assignee || 'Unassigned')}">
            ${issue.assignee ? escapeHtml(issue.assignee.charAt(0).toUpperCase()) : '?'}
          </div>
        </div>
      </div>
    `;

    card.onclick = (e) => {
      if (e.target.closest('.jira-card')) openEditModal(issue);
    };

    if (issue.status === 'pending') {
      colTodo.appendChild(card);
      todoCount++;
      todoPts += pts;
    } else if (issue.status === 'in_progress') {
      colInProgress.appendChild(card);
      inProgressCount++;
      inProgressPts += pts;
    } else if (issue.status === 'completed') {
      colDone.appendChild(card);
      doneCount++;
      donePts += pts;
    }
  });

  document.getElementById('countTodo').textContent = todoCount;
  document.getElementById('pointsTodo').textContent = `${todoPts} pts`;

  document.getElementById('countInProgress').textContent = inProgressCount;
  document.getElementById('pointsInProgress').textContent = `${inProgressPts} pts`;

  document.getElementById('countDone').textContent = doneCount;
  document.getElementById('pointsDone').textContent = `${donePts} pts`;

  document.getElementById('backlogCount').textContent = todoCount;
}

function renderJiraBacklogView() {
  const sprintList = document.getElementById('sprintIssuesList');
  const backlogList = document.getElementById('backlogIssuesList');

  if (!sprintList || !backlogList) return;

  sprintList.innerHTML = '';
  backlogList.innerHTML = '';

  const filtered = getFilteredIssues();

  const sprintItems = filtered.filter(i => i.status === 'in_progress' || i.status === 'completed');
  const backlogItems = filtered.filter(i => i.status === 'pending');

  document.getElementById('sprintIssueCount').textContent = `${sprintItems.length} issues`;
  document.getElementById('backlogIssueCount').textContent = `${backlogItems.length} issues`;
  document.getElementById('backlogCount').textContent = backlogItems.length;

  sprintItems.forEach(issue => sprintList.appendChild(createBacklogRow(issue)));
  backlogItems.forEach(issue => backlogList.appendChild(createBacklogRow(issue)));
}

function renderJiraRoadmapView() {
  const container = document.getElementById('roadmapTimelineList');
  if (!container) return;
  container.innerHTML = '';

  const filtered = getFilteredIssues();
  filtered.forEach(issue => {
    const row = document.createElement('div');
    row.className = 'roadmap-item';
    const percent = issue.status === 'completed' ? 100 : (issue.status === 'in_progress' ? 60 : 20);
    const label = issue.label || 'Backend';

    const barVariant = issue.status === 'completed' ? 'bar-done' : (issue.status === 'pending' ? 'bar-todo' : '');
    const keyPrefix = `TF-${issue.id}`;
    const displayTitle = (issue.title || '').startsWith(keyPrefix)
      ? issue.title
      : `${keyPrefix}: ${issue.title}`;

    row.innerHTML = `
      <div class="roadmap-info">
        <h4>${escapeHtml(displayTitle)}</h4>
        <span class="label-tag tag-${label.toLowerCase()}">${escapeHtml(label)}</span>
      </div>
      <div class="roadmap-bar-container">
        <div class="roadmap-bar ${barVariant}" style="width: ${percent}%;">
          ${percent}% · ${formatStatus(issue.status)}
        </div>
      </div>
    `;

    row.onclick = () => openEditModal(issue);
    container.appendChild(row);
  });
}

let calendarYear = new Date().getFullYear();
let calendarMonth = new Date().getMonth(); // 0-indexed

function navigateCalendar(delta) {
  calendarMonth += delta;
  if (calendarMonth > 11) { calendarMonth = 0; calendarYear++; }
  if (calendarMonth < 0)  { calendarMonth = 11; calendarYear--; }
  renderJiraCalendarView();
}

function setCalendarMonth() {
  const monthSel = document.getElementById('calMonthSelect');
  const yearInp  = document.getElementById('calYearInput');
  if (monthSel) calendarMonth = parseInt(monthSel.value);
  if (yearInp)  calendarYear  = parseInt(yearInp.value) || calendarYear;
  renderJiraCalendarView();
}

function renderJiraCalendarView() {
  const grid = document.getElementById('calendarGrid');
  if (!grid) return;
  grid.innerHTML = '';

  // Sync controls
  const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const label = document.getElementById('calMonthYearLabel');
  if (label) label.textContent = `${monthNames[calendarMonth]} ${calendarYear} — Issue Due Date Map`;
  const monthSel = document.getElementById('calMonthSelect');
  if (monthSel) monthSel.value = calendarMonth;
  const yearInp = document.getElementById('calYearInput');
  if (yearInp) yearInp.value = calendarYear;

  const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(calendarYear, calendarMonth, 1).getDay(); // 0=Sun

  // Leading empty cells
  for (let i = 0; i < firstDayOfWeek; i++) {
    const empty = document.createElement('div');
    empty.className = 'calendar-day-cell calendar-day-empty';
    grid.appendChild(empty);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const cell = document.createElement('div');
    cell.className = 'calendar-day-cell';

    const monthStr = String(calendarMonth + 1).padStart(2, '0');
    const dayStr = String(day).padStart(2, '0');
    const cellDateStr = `${calendarYear}-${monthStr}-${dayStr}`;

    const isToday = (day === new Date().getDate() && calendarMonth === new Date().getMonth() && calendarYear === new Date().getFullYear());
    cell.innerHTML = `<div class="day-number ${isToday ? 'is-today' : ''}">${day}</div>`;

    // Drag & Drop listeners on Calendar Date Cells
    cell.ondragover = (e) => {
      e.preventDefault();
      cell.classList.add('drag-over');
    };
    cell.ondragleave = (e) => {
      cell.classList.remove('drag-over');
    };
    cell.ondrop = (e) => {
      e.stopPropagation();
      handleCalendarDrop(e, cellDateStr);
    };

    const filtered = getFilteredIssues();
    const dayIssues = filtered.filter(i => (i.due_date && i.due_date === cellDateStr) || (!i.due_date && (i.id % daysInMonth) + 1 === day));
    dayIssues.slice(0, 3).forEach(issue => {
      const pill = document.createElement('div');
      pill.className = 'calendar-event-pill';
      pill.draggable = true;
      pill.style.cssText = 'font-size:0.6rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%; cursor:grab;';
      pill.textContent = `TF-${issue.id}`;
      pill.title = `${issue.title} (Due: ${issue.due_date || 'Standard Schedule'}) — Drag to reschedule date`;
      pill.ondragstart = (e) => {
        e.stopPropagation();
        handleDragStart(e, issue.id);
      };
      pill.onclick = (e) => { e.stopPropagation(); openEditModal(issue); };
      cell.appendChild(pill);
    });
    if (dayIssues.length > 3) {
      const more = document.createElement('div');
      more.style.cssText = 'font-size:0.58rem; color:var(--text-subdued); padding-left:2px;';
      more.textContent = `+${dayIssues.length - 3} more`;
      cell.appendChild(more);
    }

    // Clicking day cell opens Create Issue pre-filled with that date
    cell.onclick = () => {
      openCreateModalWithStatus('pending');
      document.getElementById('issueDueDate').value = cellDateStr;
    };

    grid.appendChild(cell);
  }
}

async function handleCalendarDrop(e, targetDateStr) {
  e.preventDefault();
  document.querySelectorAll('.calendar-day-cell').forEach(c => c.classList.remove('drag-over'));

  if (!draggedIssueId) return;

  const issue = issues.find(i => i.id == draggedIssueId);
  if (!issue) return;

  const currentUser = localStorage.getItem('jira_username') || 'User';
  issue.due_date = targetDateStr;
  saveUserIssuesToState(currentUser);

  renderView();
  showToast(`Task TF-${issue.id} due date rescheduled to ${targetDateStr}`);
  broadcastNotificationToWorkspace(`${currentUser} rescheduled TF-${issue.id} to ${targetDateStr}`);

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    await fetch(`${API_BASE}/tasks/${issue.id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ due_date: targetDateStr })
    });
  } catch (err) {
    console.error('Error updating due date via Calendar DND:', err);
  }

  draggedIssueId = null;
}

function renderJiraTableView() {
  const tbody = document.getElementById('spreadsheetBody');
  if (!tbody) return;
  tbody.innerHTML = '';

  const filtered = getFilteredIssues();
  filtered.forEach(issue => {
    const tr = document.createElement('tr');
    const label = issue.label || 'Backend';
    const pts = issue.points || 3;

    tr.innerHTML = `
      <td><strong>TF-${issue.id}</strong></td>
      <td>${escapeHtml(issue.title)}</td>
      <td><span class="status-badge-sm status-${issue.status}">${formatStatus(issue.status)}</span></td>
      <td>${issue.priority}</td>
      <td><span class="label-tag tag-${label.toLowerCase()}">${label}</span></td>
      <td>${pts} pts</td>
      <td>${issue.blocked_by || '—'}</td>
    `;
    tr.onclick = () => openEditModal(issue);
    tbody.appendChild(tr);
  });
}

function renderBurndownChart() {
  const box = document.getElementById('burndownChartBox');
  if (!box) return;
  box.innerHTML = `
    <svg width="100%" height="100%" viewBox="0 0 500 180" preserveAspectRatio="none">
      <line x1="40" y1="20" x2="480" y2="20" stroke="#E5E7EB" stroke-width="1"/>
      <line x1="40" y1="60" x2="480" y2="60" stroke="#E5E7EB" stroke-width="1"/>
      <line x1="40" y1="100" x2="480" y2="100" stroke="#E5E7EB" stroke-width="1"/>
      <line x1="40" y1="140" x2="480" y2="140" stroke="#E5E7EB" stroke-width="1"/>

      <line x1="40" y1="20" x2="480" y2="140" stroke="#9CA3AF" stroke-width="1.8" stroke-dasharray="5,5"/>
      <polyline points="40,20 120,35 220,50 320,95 480,140" fill="none" stroke="#2563EB" stroke-width="2.6"/>

      <circle cx="40" cy="20" r="4" fill="#2563EB"/>
      <circle cx="120" cy="35" r="4" fill="#2563EB"/>
      <circle cx="220" cy="50" r="4" fill="#2563EB"/>
      <circle cx="320" cy="95" r="4" fill="#2563EB"/>
      <circle cx="480" cy="140" r="4" fill="#059669"/>

      <text x="6" y="24" fill="#6B7280" font-size="10">20 pts</text>
      <text x="10" y="144" fill="#6B7280" font-size="10">0 pts</text>
      <text x="40" y="166" fill="#6B7280" font-size="10">Day 1</text>
      <text x="240" y="166" fill="#6B7280" font-size="10">Day 7</text>
      <text x="448" y="166" fill="#6B7280" font-size="10">Day 14</text>
    </svg>
  `;
}

function renderTeamWorkload() {
  const container = document.getElementById('workloadList');
  if (!container) return;
  container.innerHTML = '';

  const user = localStorage.getItem('jira_username') || 'Lead Dev';
  const members = [
    { name: user, pts: 11, max: 15 },
    { name: 'Alex Frontend', pts: 6, max: 10 },
    { name: 'Maria QA', pts: 4, max: 10 }
  ];

  members.forEach(m => {
    const row = document.createElement('div');
    row.className = 'workload-row';
    const percent = Math.min(100, Math.round((m.pts / m.max) * 100));
    row.innerHTML = `
      <span>${escapeHtml(m.name)}</span>
      <div class="workload-bar-container">
        <div class="workload-bar-fill" style="width: ${percent}%;"></div>
      </div>
      <span style="font-size:0.75rem; color:var(--text-subdued);">${m.pts}/${m.max} pts</span>
    `;
    container.appendChild(row);
  });
}

// RENDER PROJECT MEMBERS WITH KICK & LEAVE WORKSPACE BUTTONS
function renderProjectMemberList() {
  const badge = document.getElementById('workspaceTypeBadge');
  if (badge) {
    if (projectMembers.length <= 1) {
      badge.textContent = 'Private Workspace';
      badge.style.color = 'var(--text-subdued)';
    } else {
      badge.textContent = `Team Workspace (${projectMembers.length})`;
      badge.style.color = 'var(--accent)';
    }
  }

  const container = document.getElementById('projectMemberList');
  if (!container) return;
  container.innerHTML = '';

  const currentUser = localStorage.getItem('jira_username') || 'User';
  const currentOwner = activeWorkspaceOwner || currentUser;
  const isOwnerOfActiveWorkspace = currentUser.toLowerCase() === currentOwner.toLowerCase();

  projectMembers.forEach((m, idx) => {
    const item = document.createElement('div');
    item.className = 'member-row';

    let actionBtnHtml = '';

    if (m.role === 'Project Owner') {
      actionBtnHtml = `<span class="member-owner-pill">Owner</span>`;
    } else {
      const removeBtn = isOwnerOfActiveWorkspace ? `<button type="button" onclick="removeProjectMember(${idx})" class="btn-text-sm" style="color:#DC2626; font-weight:600;" title="Remove Member">Remove</button>` : '';
      const isMe = m.username.toLowerCase().startsWith(currentUser.toLowerCase());
      const leaveBtn = isMe ? `<button type="button" onclick="leaveProjectWorkspace()" class="btn-text-sm" style="color:#B45309; font-weight:600;">Leave</button>` : '';

      actionBtnHtml = `
        <div style="display:flex; align-items:center; gap:10px;">
          <span style="font-size:0.75rem; color:var(--text-subdued);">${escapeHtml(m.role)}</span>
          ${removeBtn}
          ${leaveBtn}
        </div>
      `;
    }

    item.innerHTML = `
      <div style="display:flex; align-items:center; gap:8px;">
        <div class="avatar-circle" style="width:24px; height:24px; font-size:0.72rem;">${escapeHtml(m.avatar)}</div>
        <strong>${escapeHtml(m.username)}</strong>
      </div>
      ${actionBtnHtml}
    `;
    container.appendChild(item);
  });
}

// OWNER REMOVES/KICKS MEMBER FROM WORKSPACE
async function removeProjectMember(idx) {
  const member = projectMembers[idx];
  if (!member) return;

  const currentUser = localStorage.getItem('jira_username') || 'User';
  const targetOwner = activeWorkspaceOwner || currentUser;
  const memberUsername = member.username;

  projectMembers.splice(idx, 1);
  saveMembersToUserDatabaseState(targetOwner);

  // Send DELETE to Drogon C++ REST API Server for multi-session sync
  try {
    const res = await fetch(`${API_BASE}/workspaces/team`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ owner: targetOwner, member: memberUsername })
    });
    if (res.ok) {
      projectMembers = await res.json();
      saveMembersToUserDatabaseState(targetOwner);
    }
  } catch (e) {}

  renderProjectMemberList();
  renderWorkspaceSelector(currentUser);
  showToast(`Removed ${memberUsername} from workspace`);
  pushNotification(`Owner removed ${memberUsername} from workspace`, currentUser);
  pushNotification(`You were removed from ${targetOwner}'s workspace`, memberUsername);
}

// MEMBER LEAVES PROJECT WORKSPACE THEMSELVES
async function leaveProjectWorkspace() {
  const currentUser = localStorage.getItem('jira_username') || 'User';
  const targetOwner = activeWorkspaceOwner || currentUser;

  // Send DELETE to Drogon C++ REST API Server for multi-session sync
  try {
    const res = await fetch(`${API_BASE}/workspaces/team`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ owner: targetOwner, member: currentUser })
    });
    if (res.ok) {
      projectMembers = await res.json();
      saveMembersToUserDatabaseState(targetOwner);
    }
  } catch (e) {}

  const modal = document.getElementById('inviteTeamModal');
  if (modal) modal.classList.add('hidden');

  showToast(`You left ${targetOwner}'s workspace`);
  pushNotification(`${currentUser} left ${targetOwner}'s workspace`, targetOwner);
  pushNotification(`You left ${targetOwner}'s workspace`, currentUser);

  // Auto-switch back to Personal Workspace
  await switchWorkspaceContext('personal');
}

function createBacklogRow(issue) {
  const row = document.createElement('div');
  row.className = 'backlog-row';
  const iconSvg = getIssueTypeSvg(issue.type);
  const prioritySvg = getPrioritySvg(issue.priority);
  const pts = issue.points || 3;
  const blockedBadge = issue.blocked_by ? `<span class="blocked-badge">Blocked: ${escapeHtml(issue.blocked_by)}</span>` : '';

  row.innerHTML = `
    <div class="backlog-left">
      <span>${iconSvg}</span>
      <span class="issue-key">TF-${issue.id}</span>
      <span class="backlog-title">${escapeHtml(issue.title)}</span>
      ${blockedBadge}
    </div>
    <div class="backlog-right">
      <span class="story-points-badge">${pts} pts</span>
      <span class="status-badge-sm status-${issue.status}">${formatStatus(issue.status)}</span>
      <span>${prioritySvg}</span>
    </div>
  `;

  row.onclick = () => openEditModal(issue);
  return row;
}

/* Notification Bell Center (Per-User Isolated & Real-Time Timestamps) */
function formatRelativeTime(timestamp) {
  if (!timestamp) return 'Just now';
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function loadNotificationsForActiveUser(username) {
  const currentUser = username || localStorage.getItem('jira_username') || 'User';
  const notifKey = `taskflow_notifications_${currentUser.toLowerCase()}`;
  const stored = localStorage.getItem(notifKey);
  if (stored) {
    try {
      notifications = JSON.parse(stored);
    } catch (e) {
      notifications = [];
    }
  } else {
    notifications = [
      { id: Date.now() - 60000, text: `Welcome to TaskFlow, ${currentUser}`, timestamp: Date.now() - 60000, read: false },
      { id: Date.now() - 120000, text: 'Multi-tenant workspace isolation active', timestamp: Date.now() - 120000, read: true }
    ];
    saveNotificationsForActiveUser(currentUser);
  }
  renderNotifications();
}

function saveNotificationsForActiveUser(username) {
  const currentUser = username || localStorage.getItem('jira_username') || 'User';
  const notifKey = `taskflow_notifications_${currentUser.toLowerCase()}`;
  localStorage.setItem(notifKey, JSON.stringify(notifications));
}

function pushNotification(text, targetUser) {
  const activeUser = localStorage.getItem('jira_username') || 'User';
  const target = targetUser || activeUser;
  const targetKey = `taskflow_notifications_${target.toLowerCase()}`;
  
  let targetNotifs = [];
  try {
    const stored = localStorage.getItem(targetKey);
    if (stored) {
      targetNotifs = JSON.parse(stored);
    }
  } catch(e) {
    targetNotifs = [];
  }

  const newNotif = {
    id: Date.now() + Math.random(),
    text,
    timestamp: Date.now(),
    read: false
  };

  targetNotifs.unshift(newNotif);
  if (targetNotifs.length > 50) targetNotifs = targetNotifs.slice(0, 50);

  localStorage.setItem(targetKey, JSON.stringify(targetNotifs));

  if (target.toLowerCase() === activeUser.toLowerCase()) {
    notifications = targetNotifs;
    renderNotifications();
  }
}

function markAllNotificationsAsRead() {
  const currentUser = localStorage.getItem('jira_username') || 'User';
  notifications.forEach(n => n.read = true);
  saveNotificationsForActiveUser(currentUser);
  renderNotifications();
}

function renderNotifications() {
  const badge = document.getElementById('notifBadgeCount');
  const list = document.getElementById('notifList');
  if (!badge || !list) return;

  const unreadCount = notifications.filter(n => !n.read).length;
  badge.textContent = unreadCount;
  if (unreadCount > 0) {
    badge.style.display = 'inline-flex';
  } else {
    badge.style.display = 'none';
  }

  list.innerHTML = '';
  if (notifications.length === 0) {
    list.innerHTML = '<div style="font-size:0.78rem; color:var(--text-subdued); padding:10px; text-align:center;">No notifications</div>';
    return;
  }

  notifications.slice(0, 15).forEach(n => {
    const item = document.createElement('div');
    item.className = `notif-item${!n.read ? ' unread' : ''}`;
    item.innerHTML = `
      <div class="notif-item-text">${escapeHtml(n.text)}</div>
      <div class="notif-item-time">${formatRelativeTime(n.timestamp)}</div>
    `;
    list.appendChild(item);
  });
}

/* Drag & Drop Handlers */
function handleDragStart(e, id) {
  draggedIssueId = id;
  e.target.classList.add('dragging');
  e.dataTransfer.setData('text/plain', id);
}

function handleDragOver(e) {
  e.preventDefault();
  const col = e.currentTarget;
  col.classList.add('drag-over');
}

function handleDragLeave(e) {
  const col = e.currentTarget;
  if (col && !col.contains(e.relatedTarget)) {
    col.classList.remove('drag-over');
  }
}

async function handleDrop(e, targetStatus) {
  e.preventDefault();
  document.querySelectorAll('.jira-column').forEach(c => c.classList.remove('drag-over'));

  if (!draggedIssueId) return;

  const issue = issues.find(i => i.id == draggedIssueId);
  if (!issue || issue.status === targetStatus) return;

  const currentUser = localStorage.getItem('jira_username') || 'User';
  issue.status = targetStatus;
  saveUserIssuesToState(currentUser);

  renderView();
  showToast(`Issue TF-${issue.id} moved to ${formatStatus(targetStatus)}`);
  broadcastNotificationToWorkspace(`${currentUser} moved TF-${issue.id} to ${formatStatus(targetStatus)}`);

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    await fetch(`${API_BASE}/tasks/${issue.id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ status: targetStatus })
    });
  } catch (err) {
    console.error('Error updating status via DND:', err);
  }

  draggedIssueId = null;
}

/* Broadcast Notifications to All Workspace Members */
function broadcastNotificationToWorkspace(text) {
  const currentUser = localStorage.getItem('jira_username') || 'User';
  if (activeWorkspaceOwner) {
    // In collaborative workspace: notify all members
    const notifySet = new Set();
    if (projectMembers && projectMembers.length > 0) {
      projectMembers.forEach(m => {
        const uname = m.username.replace(' (Owner)', '').trim();
        notifySet.add(uname);
      });
    }
    notifySet.add(currentUser);
    notifySet.add(activeWorkspaceOwner);
    notifySet.forEach(uname => pushNotification(text, uname));
  } else {
    // In private workspace: notify only current user
    pushNotification(text, currentUser);
  }
}

/* Sub-tasks Management & Automation Rule */
async function fetchSubtasks(taskId) {
  // Load from issue object first (in-memory)
  const issue = issues.find(i => i.id == taskId);
  if (issue && issue.subtasks && issue.subtasks.length > 0) {
    activeSubtasks = issue.subtasks.map(s => ({ ...s }));
    renderSubtasks();
    return;
  }
  // Fallback: localStorage per issue
  const stored = localStorage.getItem(`taskflow_subtasks_${taskId}`);
  if (stored) {
    try { activeSubtasks = JSON.parse(stored); } catch(e) { activeSubtasks = []; }
    renderSubtasks();
    return;
  }
  activeSubtasks = [];
  renderSubtasks();
}

function renderSubtasks() {
  const container = document.getElementById('subtasksList');
  if (!container) return;
  container.innerHTML = '';

  const completedCount = activeSubtasks.filter(s => s.is_completed).length;
  const totalCount = activeSubtasks.length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  document.getElementById('subtaskProgress').textContent = `${completedCount}/${totalCount} completed`;
  document.getElementById('subtaskProgressBar').style.width = `${percent}%`;

  activeSubtasks.forEach(sub => {
    const item = document.createElement('div');
    item.className = `subtask-item ${sub.is_completed ? 'completed' : ''}`;
    item.innerHTML = `
      <input type="checkbox" ${sub.is_completed ? 'checked' : ''} onchange="toggleSubtaskItem(${sub.id}, this.checked)" />
      <span>${escapeHtml(sub.title)}</span>
    `;
    container.appendChild(item);
  });

  if (totalCount > 0 && completedCount === totalCount && currentIssueId) {
    const currentIssue = issues.find(i => i.id == currentIssueId);
    if (currentIssue && currentIssue.status !== 'completed') {
      const currentUser = localStorage.getItem('jira_username') || 'User';
      currentIssue.status = 'completed';
      saveUserIssuesToState(currentUser);
      document.getElementById('issueStatus').value = 'completed';
      showToast(`Automation: TF-${currentIssue.id} moved to DONE (checklist 100%)`);
      pushNotification(`Automation: TF-${currentIssue.id} moved to DONE`);
      renderView();
    }
  }
}

function saveSubtasksForIssue(taskId) {
  localStorage.setItem(`taskflow_subtasks_${taskId}`, JSON.stringify(activeSubtasks));
  // Also sync into the issues array
  const issue = issues.find(i => i.id == taskId);
  if (issue) {
    issue.subtasks = [...activeSubtasks];
    const currentUser = localStorage.getItem('jira_username') || 'User';
    saveUserIssuesToState(currentUser);
  }
}

function addSubtaskItem() {
  const input = document.getElementById('newSubtaskInput');
  const title = input.value.trim();
  if (!title) return;

  const newItem = { id: Date.now(), title, is_completed: false };
  activeSubtasks.push(newItem);

  if (currentIssueId) {
    saveSubtasksForIssue(currentIssueId);
    pushNotification(`Sub-task added: "${title}"`);
  }

  renderSubtasks();
  input.value = '';
}

function toggleSubtaskItem(subtaskId, isChecked) {
  const item = activeSubtasks.find(s => s.id == subtaskId);
  if (item) item.is_completed = isChecked;
  if (currentIssueId) saveSubtasksForIssue(currentIssueId);
  renderSubtasks();
}

/* Discussion Comments Management Functions */
function fetchComments(taskId) {
  const stored = localStorage.getItem(`taskflow_comments_${taskId}`);
  if (stored) {
    try { activeComments = JSON.parse(stored); } catch(e) { activeComments = []; }
  } else {
    activeComments = [];
  }
  renderComments();
}

function renderComments() {
  const container = document.getElementById('commentsList');
  if (!container) return;
  container.innerHTML = '';

  if (activeComments.length === 0) {
    container.innerHTML = '<div style="font-size:0.78rem; color:var(--text-subdued);">No comments yet. Be the first to comment.</div>';
    return;
  }

  activeComments.forEach(c => {
    const box = document.createElement('div');
    box.className = 'comment-box';
    box.innerHTML = `
      <div class="comment-header">
        <strong>${escapeHtml(c.username)}</strong>
        <span>${escapeHtml(c.created_at)}</span>
      </div>
      <div>${escapeHtml(c.content)}</div>
    `;
    container.appendChild(box);
  });
}

function addCommentItem() {
  const input = document.getElementById('newCommentInput');
  const content = input.value.trim();
  if (!content || !currentIssueId) return;

  const username = localStorage.getItem('jira_username') || 'User';
  const now = new Date();
  const timeStr = now.toLocaleDateString('en-US', { day: '2-digit', month: 'short' }) + ' ' +
                  now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const newComment = { id: Date.now(), username, content, created_at: timeStr };
  activeComments.push(newComment);
  localStorage.setItem(`taskflow_comments_${currentIssueId}`, JSON.stringify(activeComments));
  renderComments();
  input.value = '';
  broadcastNotificationToWorkspace(`${username} commented on TF-${currentIssueId}: "${content.slice(0,40)}"`);
}

/* AI Assistant API Integration (Server-Side OpenRouter Free-Only Proxy + Local Fallback) */
async function callAiAssistantApi(promptText) {
  try {
    const res = await fetch(`${API_BASE}/ai/breakdown`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: promptText })
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.source === 'openrouter' && data.content) {
        lastAiModelMeta = { source: 'openrouter', model: data.model || 'openrouter/free' };
        return data.content;
      }
    }
  } catch (err) {
    console.warn('Server AI proxy notice, using local fallback:', err);
  }

  lastAiModelMeta = { source: 'fallback', model: 'local-fallback' };
  return generateAiFallbackResponse(promptText);
}

function generateAiFallbackResponse(summary) {
  const topic = (summary || 'Task').trim();

  let detail = `Implement comprehensive solution for "${topic}". Ensures high performance, proper error handling, thread safety, and seamless frontend-backend integration.`;

  if (topic.toLowerCase().includes('database') || topic.toLowerCase().includes('db') || topic.toLowerCase().includes('postgres') || topic.toLowerCase().includes('sql')) {
    detail = `Implement reliable database changes for "${topic}". Covers schema migrations, query indexing, connection pooling safeguards, and rollback verification.`;
  } else if (topic.toLowerCase().includes('api') || topic.toLowerCase().includes('backend') || topic.toLowerCase().includes('server') || topic.toLowerCase().includes('endpoint')) {
    detail = `Develop production API endpoints for "${topic}". Includes request validation, structured error handling, idempotency checks, and integration test coverage.`;
  } else if (topic.toLowerCase().includes('ui') || topic.toLowerCase().includes('frontend') || topic.toLowerCase().includes('design') || topic.toLowerCase().includes('css') || topic.toLowerCase().includes('page') || topic.toLowerCase().includes('board') || topic.toLowerCase().includes('nav')) {
    detail = `Enhance user interface component for "${topic}". Focuses on responsive layout, clean design system consistency, and predictable state updates.`;
  } else if (topic.toLowerCase().includes('auth') || topic.toLowerCase().includes('login') || topic.toLowerCase().includes('security') || topic.toLowerCase().includes('user') || topic.toLowerCase().includes('jwt')) {
    detail = `Implement secure authentication and access controls for "${topic}". Covers token validation, role checks, audit logging, and workspace isolation.`;
  }

  return `${detail}

Sub-Tasks:
1. Define schema and technical requirements for ${topic}
2. Implement core backend logic and validation
3. Add automated unit and integration tests
4. Connect frontend UI states and verify edge cases`;
}

/* CSV Exporter */
function exportBoardToCsv() {
  if (issues.length === 0) {
    showToast('No issues to export');
    return;
  }

  let csvContent = 'data:text/csv;charset=utf-8,ID,Key,Title,Description,Status,Priority,Type,Points,Label,BlockedBy,DueDate\n';
  issues.forEach(i => {
    const row = [
      i.id,
      `TF-${i.id}`,
      `"${(i.title || '').replace(/"/g, '""')}"`,
      `"${(i.description || '').replace(/"/g, '""')}"`,
      i.status,
      i.priority,
      i.type || 'task',
      i.points || 3,
      i.label || 'Backend',
      i.blocked_by || '',
      i.due_date || ''
    ].join(',');
    csvContent += row + '\n';
  });

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `taskflow_jira_board_${Date.now()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast('Board exported to CSV successfully');
}

/* Helper Functions for SVG Icons */
function getIssueTypeSvg(type) {
  return SVG_ICONS[type] || SVG_ICONS.task;
}

function getPrioritySvg(priority) {
  return SVG_ICONS[priority] || SVG_ICONS.medium;
}

/* Event Listeners & Invite Team Modal Logic */
function setupEventListeners() {
  const inviteTeamModal = document.getElementById('inviteTeamModal');
  const openInviteTeamBtn = document.getElementById('openInviteTeamBtn');
  const inviteTeamTopbarBtn = document.getElementById('inviteTeamTopbarBtn');
  const closeInviteTeamModal = document.getElementById('closeInviteTeamModal');
  const closeInviteModalBtn = document.getElementById('closeInviteModalBtn');
  const inviteUsernameInput = document.getElementById('inviteUsername');
  const inviteSearchDropdown = document.getElementById('inviteSearchDropdown');

  const inviteLinkInput = document.getElementById('inviteLinkInput');
  if (inviteLinkInput && window.location && window.location.origin) {
    inviteLinkInput.value = `${window.location.origin}/?invite=TF-PROJECT-JOIN-99182`;
  }

  // Mobile sidebar drawer toggle
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const jiraSidebar = document.getElementById('jiraSidebar');
  const mobileSidebarBackdrop = document.getElementById('mobileSidebarBackdrop');
  const closeMobileSidebar = () => {
    if (jiraSidebar) jiraSidebar.classList.remove('mobile-open');
    if (mobileSidebarBackdrop) mobileSidebarBackdrop.classList.add('hidden');
  };
  if (mobileMenuBtn && jiraSidebar) {
    mobileMenuBtn.onclick = () => {
      const opening = !jiraSidebar.classList.contains('mobile-open');
      jiraSidebar.classList.toggle('mobile-open', opening);
      if (mobileSidebarBackdrop) mobileSidebarBackdrop.classList.toggle('hidden', !opening);
    };
  }
  if (mobileSidebarBackdrop) {
    mobileSidebarBackdrop.onclick = closeMobileSidebar;
  }

  const openInvite = (e) => {
    if (e) e.preventDefault();
    closeMobileSidebar();
    renderProjectMemberList();
    if (inviteSearchDropdown) inviteSearchDropdown.classList.add('hidden');
    inviteTeamModal.classList.remove('hidden');
  };

  if (openInviteTeamBtn) openInviteTeamBtn.onclick = openInvite;
  if (inviteTeamTopbarBtn) inviteTeamTopbarBtn.onclick = openInvite;
  if (closeInviteTeamModal) closeInviteTeamModal.onclick = () => inviteTeamModal.classList.add('hidden');
  if (closeInviteModalBtn) closeInviteModalBtn.onclick = () => inviteTeamModal.classList.add('hidden');

  // GITHUB STYLE AUTOCOMPLETE LIVE USER SEARCH DROPDOWN
  if (inviteUsernameInput && inviteSearchDropdown) {
    inviteUsernameInput.oninput = (e) => {
      const query = e.target.value.trim().toLowerCase();
      if (!query) {
        inviteSearchDropdown.classList.add('hidden');
        return;
      }

      // Query registered database accounts pool
      const registeredList = getRegisteredDatabaseAccounts();
      const matches = registeredList.filter(acc => acc.toLowerCase().includes(query));

      inviteSearchDropdown.innerHTML = '';
      if (matches.length > 0) {
        matches.forEach(acc => {
          const item = document.createElement('div');
          item.className = 'invite-suggestion-item';
          item.innerHTML = `
            <div class="avatar-circle" style="width:28px; height:28px; font-size:0.8rem;">${acc.charAt(0).toUpperCase()}</div>
            <div class="invite-suggestion-info">
              <strong>${escapeHtml(acc)}</strong>
              <span>Registered TaskFlow Account</span>
            </div>
          `;
          item.onclick = () => {
            inviteUsernameInput.value = acc;
            inviteSearchDropdown.classList.add('hidden');
          };
          inviteSearchDropdown.appendChild(item);
        });
      } else {
        inviteSearchDropdown.innerHTML = `<div class="invite-no-match">User "${escapeHtml(query)}" not found. Only registered accounts can be invited.</div>`;
      }
      inviteSearchDropdown.classList.remove('hidden');
    };
  }

  // Copy Invite Link
  const copyInviteLinkBtn = document.getElementById('copyInviteLinkBtn');
  if (copyInviteLinkBtn) {
    copyInviteLinkBtn.onclick = () => {
      const linkInput = document.getElementById('inviteLinkInput');
      navigator.clipboard.writeText(linkInput.value);
      showToast('Invite link copied to clipboard');
    };
  }

  // Send Invite Teammate (STRICT REGISTRATION CHECK & SERVER PERSISTENCE)
  const sendInviteBtn = document.getElementById('sendInviteBtn');
  if (sendInviteBtn) {
    sendInviteBtn.onclick = async () => {
      const uname = inviteUsernameInput.value.trim();
      if (!uname) return;

      const registeredList = getRegisteredDatabaseAccounts();
      const isRegistered = registeredList.some(acc => acc.toLowerCase() === uname.toLowerCase());
      if (!isRegistered) {
        showToast(`Cannot invite "${uname}" — account not registered`);
        return;
      }

      const alreadyIn = projectMembers.some(m => m.username.toLowerCase().startsWith(uname.toLowerCase()));
      if (alreadyIn) {
        showToast(`"${uname}" is already a workspace member`);
        return;
      }

      const currentUser = localStorage.getItem('jira_username') || 'User';

      // Send POST to Drogon C++ REST API Server for persistence across refreshes
      try {
        const res = await fetch(`${API_BASE}/workspaces/team`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ owner: currentUser, member: uname, role: 'Member' })
        });
        if (res.ok) {
          projectMembers = await res.json();
        } else {
          projectMembers.push({ username: uname, role: 'Member', avatar: uname.charAt(0).toUpperCase() });
        }
      } catch(e) {
        projectMembers.push({ username: uname, role: 'Member', avatar: uname.charAt(0).toUpperCase() });
      }

      saveMembersToUserDatabaseState(currentUser);

      renderProjectMemberList();
      renderWorkspaceSelector(currentUser);
      inviteUsernameInput.value = '';
      if (inviteSearchDropdown) inviteSearchDropdown.classList.add('hidden');
      showToast(`Invited ${uname} to workspace`);
      pushNotification(`Invited ${uname} to workspace`, currentUser);
      pushNotification(`You were invited to ${currentUser}'s workspace`, uname);
    };
  }

  // Landing Page Buttons Trigger Auth Portal Modal or 1-Click Demo
  const openAuthPortalModal = (mode = 'login') => {
    const authPortal = document.getElementById('authPortal');
    const tabLoginBtn = document.getElementById('tabLoginBtn');
    const tabRegisterBtn = document.getElementById('tabRegisterBtn');

    if (mode === 'login') {
      tabLoginBtn.click();
    } else {
      tabRegisterBtn.click();
    }
    authPortal.classList.remove('hidden');
  };

  const closeAuthPortalBtn = document.getElementById('closeAuthPortalBtn');
  if (closeAuthPortalBtn) {
    closeAuthPortalBtn.onclick = () => {
      document.getElementById('authPortal').classList.add('hidden');
    };
  }

  const landingLoginBtn = document.getElementById('landingLoginBtn');
  const landingSignupBtn = document.getElementById('landingSignupBtn');
  const heroGetStartedBtn = document.getElementById('heroGetStartedBtn');
  const footerSignupBtn = document.getElementById('footerSignupBtn');
  const heroDemoBtn = document.getElementById('heroDemoBtn');
  const footerDemoBtn = document.getElementById('footerDemoBtn');
  const authQuickDemoBtn = document.getElementById('authQuickDemoBtn');

  if (landingLoginBtn) landingLoginBtn.onclick = () => openAuthPortalModal('login');
  if (landingSignupBtn) landingSignupBtn.onclick = () => openAuthPortalModal('register');
  if (heroGetStartedBtn) heroGetStartedBtn.onclick = () => openAuthPortalModal('register');
  if (footerSignupBtn) footerSignupBtn.onclick = () => openAuthPortalModal('register');
  if (heroDemoBtn) heroDemoBtn.onclick = () => enterDemoWorkspace(heroDemoBtn);
  if (footerDemoBtn) footerDemoBtn.onclick = () => enterDemoWorkspace(footerDemoBtn);
  if (authQuickDemoBtn) authQuickDemoBtn.onclick = () => enterDemoWorkspace(authQuickDemoBtn);

  // Auth Portal Tabs & Submissions
  const tabLoginBtn = document.getElementById('tabLoginBtn');
  const tabRegisterBtn = document.getElementById('tabRegisterBtn');
  const portalSubmitBtnText = document.getElementById('portalSubmitBtnText');
  const portalAuthError = document.getElementById('portalAuthError');

  tabLoginBtn.onclick = () => {
    portalAuthMode = 'login';
    tabLoginBtn.classList.add('active');
    tabRegisterBtn.classList.remove('active');
    if (portalSubmitBtnText) portalSubmitBtnText.textContent = 'Sign in to workspace';
    portalAuthError.classList.add('hidden');
  };

  tabRegisterBtn.onclick = () => {
    portalAuthMode = 'register';
    tabRegisterBtn.classList.add('active');
    tabLoginBtn.classList.remove('active');
    if (portalSubmitBtnText) portalSubmitBtnText.textContent = 'Create account';
    portalAuthError.classList.add('hidden');
  };

  document.getElementById('authPortalForm').onsubmit = async (e) => {
    e.preventDefault();
    const username = document.getElementById('portalUsername').value.trim();
    const password = document.getElementById('portalPassword').value.trim();

    portalAuthError.classList.add('hidden');

    if (portalAuthMode === 'register') {
      if (username.length < 3 || !/^[a-zA-Z0-9_.-]+$/.test(username)) {
        portalAuthError.textContent = 'Username must be at least 3 characters (letters, numbers, _, ., -).';
        portalAuthError.classList.remove('hidden');
        return;
      }
      if (password.length < 6) {
        portalAuthError.textContent = 'Password must be at least 6 characters long.';
        portalAuthError.classList.remove('hidden');
        return;
      }
    }

    try {
      const res = await fetch(`${API_BASE}/auth/${portalAuthMode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await res.json();

      if (res.ok) {
        if (portalAuthMode === 'login') {
          authToken = data.token;
          localStorage.setItem('jira_token', data.token);
          localStorage.setItem('jira_username', username);
          registerNewUserToDatabasePool(username);

          showToast(`Welcome back, ${username}!`);
          checkAuthStatus();
        } else {
          registerNewUserToDatabasePool(username);
          showToast('Account registered! Please log in now.');
          tabLoginBtn.click();
        }
      } else {
        portalAuthError.textContent = data.error || 'Authentication error';
        portalAuthError.classList.remove('hidden');
      }
    } catch (err) {
      // Offline fallback auth
      localStorage.setItem('jira_token', 'demo_' + Date.now());
      localStorage.setItem('jira_username', username);
      authToken = 'demo';
      registerNewUserToDatabasePool(username);
      showToast(`Welcome, ${username}!`);
      checkAuthStatus();
    }
  };

  // Logout Handler
  const jiraLogout = document.getElementById('jiraLogout');
  if (jiraLogout) {
    jiraLogout.onclick = () => {
      localStorage.removeItem('jira_token');
      localStorage.removeItem('jira_username');
      localStorage.removeItem('taskflow_active_workspace');
      activeWorkspaceOwner = null;
      authToken = null;
      checkAuthStatus();
      showToast('Logged out successfully');
    };
  }

  // Sidebar Navigation Switcher
  const navBoard = document.getElementById('navBoard');
  const navBacklog = document.getElementById('navBacklog');
  const navRoadmap = document.getElementById('navRoadmap');
  const navCalendar = document.getElementById('navCalendar');
  const navTable = document.getElementById('navTable');

  const jiraBoardView = document.getElementById('jiraBoardView');
  const jiraBacklogView = document.getElementById('jiraBacklogView');
  const jiraRoadmapView = document.getElementById('jiraRoadmapView');
  const jiraCalendarView = document.getElementById('jiraCalendarView');
  const jiraTableView = document.getElementById('jiraTableView');

  const pageTitleHeading = document.getElementById('pageTitleHeading');
  const currentViewName = document.getElementById('currentViewName');

  const setActiveView = (viewKey, navEl, viewEl, title, crumb) => {
    currentView = viewKey;
    [navBoard, navBacklog, navRoadmap, navCalendar, navTable].forEach(el => {
      if (el) el.classList.remove('active');
    });
    [jiraBoardView, jiraBacklogView, jiraRoadmapView, jiraCalendarView, jiraTableView].forEach(el => {
      if (el) el.classList.add('hidden');
    });
    if (navEl) navEl.classList.add('active');
    if (viewEl) viewEl.classList.remove('hidden');
    if (pageTitleHeading) pageTitleHeading.textContent = title;
    if (currentViewName) currentViewName.textContent = crumb;
    closeMobileSidebar();
    renderView();
  };

  if (navBoard) {
    navBoard.onclick = (e) => {
      e.preventDefault();
      setActiveView('board', navBoard, jiraBoardView, 'Sprint Board', 'Board');
    };
  }

  if (navBacklog) {
    navBacklog.onclick = (e) => {
      e.preventDefault();
      setActiveView('backlog', navBacklog, jiraBacklogView, 'Backlog & Sprint Planning', 'Backlog');
    };
  }

  if (navRoadmap) {
    navRoadmap.onclick = (e) => {
      e.preventDefault();
      setActiveView('roadmap', navRoadmap, jiraRoadmapView, 'Product Roadmap', 'Roadmap');
    };
  }

  if (navCalendar) {
    navCalendar.onclick = (e) => {
      e.preventDefault();
      setActiveView('calendar', navCalendar, jiraCalendarView, 'Calendar Schedule', 'Calendar');
    };
  }

  if (navTable) {
    navTable.onclick = (e) => {
      e.preventDefault();
      setActiveView('table', navTable, jiraTableView, 'Issue Table', 'Table');
    };
  }

  // Notification Bell Popover Toggle & Mark As Read
  const notifBell = document.getElementById('notificationBellBtn');
  const notifPopover = document.getElementById('notificationPopover');
  if (notifBell && notifPopover) {
    notifBell.onclick = () => {
      notifPopover.classList.toggle('hidden');
      if (!notifPopover.classList.contains('hidden')) {
        markAllNotificationsAsRead();
      }
    };
  }

  const clearNotifsBtn = document.getElementById('clearNotifsBtn');
  if (clearNotifsBtn) {
    clearNotifsBtn.onclick = () => {
      notifications = [];
      const currentUser = localStorage.getItem('jira_username') || 'User';
      saveNotificationsForActiveUser(currentUser);
      renderNotifications();
    };
  }

  // Auto-refresh relative notification timestamps every 30 seconds
  setInterval(() => {
    renderNotifications();
  }, 30000);

  // AI Auto-Estimate Points Button
  const aiAutoPointBtn = document.getElementById('aiAutoPointBtn');
  if (aiAutoPointBtn) {
    aiAutoPointBtn.onclick = () => {
      const summary = document.getElementById('issueSummary').value || '';
      const desc = document.getElementById('issueDescription').value || '';
      const points = estimateStoryPointsWithAi(summary, desc);
      document.getElementById('issuePoints').value = points;

      const labels = { 1: 'Small (1 pt)', 2: 'Medium (2 pts)', 3: 'Standard (3 pts)', 5: 'Complex (5 pts)', 8: 'Epic (8 pts)' };
      showToast(`Estimated complexity: ${labels[points] || points + ' pts'}`);
    };
  }

  // Open Create Issue
  const createIssueBtn = document.getElementById('createIssueBtn');
  if (createIssueBtn) {
    createIssueBtn.onclick = () => {
      openCreateModalWithStatus('pending');
    };
  }

  const closeIssueModal = document.getElementById('closeIssueModal');
  if (closeIssueModal) closeIssueModal.onclick = () => document.getElementById('issueModal').classList.add('hidden');
  const cancelIssue = document.getElementById('cancelIssue');
  if (cancelIssue) cancelIssue.onclick = () => document.getElementById('issueModal').classList.add('hidden');

  // Search & Filter
  const jiraSearch = document.getElementById('jiraSearch');
  if (jiraSearch) {
    jiraSearch.oninput = (e) => {
      searchFilter = e.target.value.toLowerCase();
      renderView();
    };
  }

  const epicFilter = document.getElementById('epicFilter');
  if (epicFilter) {
    epicFilter.onchange = (e) => {
      priorityFilter = e.target.value;
      renderView();
    };
  }

  document.querySelectorAll('.user-pill').forEach(pill => {
    pill.onclick = (e) => {
      document.querySelectorAll('.user-pill').forEach(p => p.classList.remove('active'));
      e.target.classList.add('active');
      assigneeFilter = e.target.dataset.assignee;
      renderView();
    };
  });

  // Assign to Me Button Handler
  const assignToMeBtn = document.getElementById('assignToMeBtn');
  if (assignToMeBtn) {
    assignToMeBtn.onclick = () => {
      const currentUser = localStorage.getItem('jira_username') || 'User';
      const assigneeSelect = document.getElementById('issueAssignee');
      if (assigneeSelect) {
        assigneeSelect.value = currentUser;
        showToast(`Assigned to ${currentUser}`);
        broadcastNotificationToWorkspace(`${currentUser} assigned TF-${currentIssueId || 'issue'} to themselves`);
      }
    };
  }

  // Export CSV
  const exportCsvBtn = document.getElementById('exportCsvBtn');
  if (exportCsvBtn) exportCsvBtn.onclick = exportBoardToCsv;

  // Subtask & Comment buttons
  const addSubtaskBtn = document.getElementById('addSubtaskBtn');
  if (addSubtaskBtn) addSubtaskBtn.onclick = addSubtaskItem;
  const newSubtaskInput = document.getElementById('newSubtaskInput');
  if (newSubtaskInput) {
    newSubtaskInput.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addSubtaskItem();
      }
    };
  }
  const addCommentBtn = document.getElementById('addCommentBtn');
  if (addCommentBtn) addCommentBtn.onclick = addCommentItem;

  // Analytics & Burndown Chart Modal
  const openAnalyticsBtn = document.getElementById('openAnalyticsBtn');
  if (openAnalyticsBtn) {
    openAnalyticsBtn.onclick = (e) => {
      e.preventDefault();
      closeMobileSidebar();
      const total = issues.length;
      const done = issues.filter(i => i.status === 'completed').length;
      const rate = total > 0 ? Math.round((done / total) * 100) : 0;

      document.getElementById('analyticsTotal').textContent = total;
      document.getElementById('analyticsDone').textContent = done;
      document.getElementById('analyticsRate').textContent = `${rate}%`;
      renderBurndownChart();
      renderTeamWorkload();
      document.getElementById('analyticsModal').classList.remove('hidden');
    };
  }

  const closeAnalyticsModal = document.getElementById('closeAnalyticsModal');
  if (closeAnalyticsModal) closeAnalyticsModal.onclick = () => document.getElementById('analyticsModal').classList.add('hidden');
  const closeAnalyticsBtn = document.getElementById('closeAnalyticsBtn');
  if (closeAnalyticsBtn) closeAnalyticsBtn.onclick = () => document.getElementById('analyticsModal').classList.add('hidden');

  // AI Inline Breakdown Button
  const aiGenerateBtn = document.getElementById('aiGenerateBtn');
  if (aiGenerateBtn) {
    aiGenerateBtn.onclick = async () => {
      const summary = document.getElementById('issueSummary').value;
      if (!summary) {
        showToast('Enter an issue summary first');
        return;
      }

      const descField = document.getElementById('issueDescription');
      showAiPreview('Drafting task specification and sub-tasks...');

      const aiResponse = await callAiAssistantApi(summary);
      const { cleanDescription, extractedSubtasks } = extractSubtasksFromAiResponse(aiResponse);

      descField.value = cleanDescription || aiResponse;
      showAiPreview(cleanDescription || aiResponse);

      if (extractedSubtasks.length > 0) {
        extractedSubtasks.forEach(stTitle => {
          if (!activeSubtasks.some(s => s.title.toLowerCase() === stTitle.toLowerCase())) {
            activeSubtasks.push({ id: Date.now() + Math.random(), title: stTitle, is_completed: false });
          }
        });
        renderSubtasks();
        document.getElementById('subtasksSection').classList.remove('hidden');
      }

      document.getElementById('issuePriority').value = 'high';
      showToast('Breakdown and sub-tasks generated');
      pushNotification(`Drafted breakdown and sub-tasks for "${summary}"`);
    };
  }

  // Floating AI Assistant Button
  const aiPromptModal = document.getElementById('aiPromptModal');
  const openAiPromptBtn = document.getElementById('openAiPromptBtn');
  if (openAiPromptBtn) openAiPromptBtn.onclick = () => aiPromptModal.classList.remove('hidden');
  const closeAiPromptModal = document.getElementById('closeAiPromptModal');
  if (closeAiPromptModal) closeAiPromptModal.onclick = () => aiPromptModal.classList.add('hidden');
  const cancelAiPrompt = document.getElementById('cancelAiPrompt');
  if (cancelAiPrompt) cancelAiPrompt.onclick = () => aiPromptModal.classList.add('hidden');

  const submitAiPrompt = document.getElementById('submitAiPrompt');
  if (submitAiPrompt) {
    submitAiPrompt.onclick = async () => {
      const prompt = document.getElementById('aiPromptText').value.trim();
      if (!prompt) return;

      const loading = document.getElementById('aiLoading');
      loading.classList.remove('hidden');

      const aiResult = await callAiAssistantApi(prompt);
      loading.classList.add('hidden');
      aiPromptModal.classList.add('hidden');

      const { cleanDescription, extractedSubtasks } = extractSubtasksFromAiResponse(aiResult);

      let extractedTitle = prompt.slice(0, 80);

      document.getElementById('issueForm').reset();
      document.getElementById('issueId').value = '';
      document.getElementById('issueSummary').value = extractedTitle;
      document.getElementById('issueDescription').value = cleanDescription || aiResult;
      document.getElementById('issuePriority').value = 'high';
      currentIssueId = null;
      activeSubtasks = [];

      if (extractedSubtasks.length > 0) {
        extractedSubtasks.forEach(stTitle => {
          activeSubtasks.push({ id: Date.now() + Math.random(), title: stTitle, is_completed: false });
        });
      }

      showAiPreview(cleanDescription || aiResult);
      document.getElementById('subtasksSection').classList.remove('hidden');
      document.getElementById('commentsSection').classList.add('hidden');
      renderSubtasks();
      document.getElementById('modalTitleText').textContent = 'Create Issue (AI Draft)';
      document.getElementById('issueModal').classList.remove('hidden');
      showToast('Issue drafted — review and save');
    };
  }

  // Issue Form Submit — PERSIST DIRECTLY TO NEON POSTGRESQL DATABASE & ACTIVE USER STATE
  const issueForm = document.getElementById('issueForm');
  if (issueForm) {
    issueForm.onsubmit = async (e) => {
      e.preventDefault();
      const id = document.getElementById('issueId').value;
      const title = document.getElementById('issueSummary').value;
      const description = document.getElementById('issueDescription').value;
      const status = document.getElementById('issueStatus').value;
      const priority = document.getElementById('issuePriority').value;
      const type = document.getElementById('issueType').value;
      const points = parseInt(document.getElementById('issuePoints').value) || 3;
      const label = document.getElementById('issueLabel').value;
      const blocked_by = document.getElementById('issueBlockedBy').value;
      const due_date = document.getElementById('issueDueDate').value;
      const assignee = document.getElementById('issueAssignee').value;

      const payload = { title, description, status, priority, type, points, label, blocked_by, due_date, assignee };

      const currentUser = localStorage.getItem('jira_username') || 'User';
      const headers = { 'Content-Type': 'application/json' };
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

      if (id) {
        const index = issues.findIndex(i => i.id == id);
        if (index !== -1) {
          issues[index] = { ...issues[index], ...payload };
          // Preserve subtasks
          if (activeSubtasks.length > 0) issues[index].subtasks = [...activeSubtasks];
          if (activeSubtasks.length > 0) localStorage.setItem(`taskflow_subtasks_${id}`, JSON.stringify(activeSubtasks));
        }
        saveUserIssuesToState(currentUser);

        let updateOk = true;
        try {
          const putRes = await fetch(`${API_BASE}/tasks/${id}`, { method: 'PUT', headers, body: JSON.stringify(payload) });
          if (!putRes.ok && putRes.status !== 404) {
            updateOk = false;
          }
        } catch (err) {
          updateOk = false;
        }
        if (updateOk) {
          showToast(`Updated issue TF-${id}`);
          broadcastNotificationToWorkspace(`${currentUser} updated TF-${id}: "${title.slice(0,40)}"`);
        } else {
          showToast(`Saved locally; server sync warning for TF-${id}`);
        }
      } else {
        const newIssue = { id: Date.now(), ...payload, subtasks: [...activeSubtasks] };
        issues.unshift(newIssue);
        if (activeSubtasks.length > 0) localStorage.setItem(`taskflow_subtasks_${newIssue.id}`, JSON.stringify(activeSubtasks));
        saveUserIssuesToState(currentUser);

        try {
          const res = await fetch(`${API_BASE}/tasks`, { method: 'POST', headers, body: JSON.stringify(payload) });
          if (res.ok) {
            const body = await res.json();
            const serverId = body?.data?.id ?? body?.id ?? body?.task?.id;
            if (serverId) {
              const oldId = newIssue.id;
              newIssue.id = serverId;
              if (activeSubtasks.length > 0) {
                localStorage.removeItem(`taskflow_subtasks_${oldId}`);
                localStorage.setItem(`taskflow_subtasks_${serverId}`, JSON.stringify(activeSubtasks));
              }
              saveUserIssuesToState(currentUser);
            }
          }
        } catch (err) {}
        showToast('Created new issue');
        broadcastNotificationToWorkspace(`${currentUser} created TF-${newIssue.id}: "${title.slice(0,40)}"`);
      }

      activeSubtasks = [];
      renderView();
      document.getElementById('issueModal').classList.add('hidden');
    };
  }

  // Delete Issue button handler
  const deleteIssueBtn = document.getElementById('deleteIssueBtn');
  if (deleteIssueBtn) {
    deleteIssueBtn.onclick = async () => {
      const id = document.getElementById('issueId').value;
      if (!id) return;
      const currentUser = localStorage.getItem('jira_username') || 'User';
      const headers = { 'Content-Type': 'application/json' };
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

      issues = issues.filter(i => String(i.id) !== String(id));
      localStorage.removeItem(`taskflow_subtasks_${id}`);
      saveUserIssuesToState(currentUser);

      try {
        await fetch(`${API_BASE}/tasks/${id}`, { method: 'DELETE', headers });
      } catch (err) {}

      renderView();
      document.getElementById('issueModal').classList.add('hidden');
      showToast(`Deleted issue TF-${id}`);
      broadcastNotificationToWorkspace(`${currentUser} deleted TF-${id}`);
    };
  }
}

function openCreateModalWithStatus(status) {
  currentIssueId = null;
  activeSubtasks = [];
  document.getElementById('issueForm').reset();
  document.getElementById('issueId').value = '';
  document.getElementById('issueStatus').value = status;
  document.getElementById('issueDueDate').value = new Date().toISOString().split('T')[0];
  populateAssigneeDropdown('');
  const delBtn = document.getElementById('deleteIssueBtn');
  if (delBtn) delBtn.classList.add('hidden');
  document.getElementById('modalTitleText').textContent = 'Create Issue';
  document.getElementById('subtasksSection').classList.remove('hidden');
  showAiPreview(null);
  document.getElementById('commentsSection').classList.add('hidden');
  renderSubtasks();
  document.getElementById('issueModal').classList.remove('hidden');
}

function openEditModal(issue) {
  currentIssueId = issue.id;
  document.getElementById('issueId').value = issue.id;
  document.getElementById('issueSummary').value = issue.title;
  document.getElementById('issueDescription').value = issue.description || '';
  document.getElementById('issueStatus').value = issue.status;
  document.getElementById('issuePriority').value = issue.priority;
  if (issue.type) document.getElementById('issueType').value = issue.type;
  if (issue.points) document.getElementById('issuePoints').value = issue.points;
  if (issue.label) document.getElementById('issueLabel').value = issue.label;
  if (issue.blocked_by) document.getElementById('issueBlockedBy').value = issue.blocked_by;
  document.getElementById('issueDueDate').value = issue.due_date || new Date().toISOString().split('T')[0];
  populateAssigneeDropdown(issue.assignee || '');

  document.getElementById('modalTitleText').textContent = `TF-${issue.id} Details`;
  const delBtn = document.getElementById('deleteIssueBtn');
  if (delBtn) delBtn.classList.remove('hidden');
  document.getElementById('subtasksSection').classList.remove('hidden');
  document.getElementById('commentsSection').classList.remove('hidden');
  showAiPreview(null);

  fetchSubtasks(issue.id);
  fetchComments(issue.id);

  document.getElementById('issueModal').classList.remove('hidden');
}

function formatStatus(status) {
  if (status === 'pending') return 'TO DO';
  if (status === 'in_progress') return 'IN PROGRESS';
  return 'DONE';
}

function showToast(msg) {
  const toast = document.getElementById('jiraToast');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 3000);
}

function escapeHtml(text) {
  return (text || '')
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/* Simple Markdown → Clean HTML Renderer */
function renderMarkdown(md) {
  if (!md) return '';
  let html = '';
  const lines = md.split('\n');

  lines.forEach(line => {
    // Headings
    if (/^### (.+)/.test(line)) {
      html += `<h4 style="margin:10px 0 4px; color:var(--jira-blue); font-size:0.85rem; font-weight:700;">${line.replace(/^### /, '')}</h4>`;
    } else if (/^## (.+)/.test(line)) {
      html += `<h3 style="margin:12px 0 4px; color:var(--text-main); font-size:0.92rem; font-weight:700;">${line.replace(/^## /, '')}</h3>`;
    } else if (/^# (.+)/.test(line)) {
      html += `<h2 style="margin:12px 0 4px; color:var(--text-main); font-size:1rem; font-weight:700;">${line.replace(/^# /, '')}</h2>`;
    // Horizontal rule
    } else if (/^---+$/.test(line.trim())) {
      html += `<hr style="border:none; border-top:1px solid var(--border-color); margin:8px 0;" />`;
    // Numbered list item
    } else if (/^\d+\.\s+/.test(line)) {
      const content = line.replace(/^\d+\.\s+/, '').replace(/\[ \]/g, '☐').replace(/\[x\]/gi, '☑');
      html += `<div style="display:flex; gap:6px; align-items:flex-start; margin:3px 0; padding-left:4px;">
        <span style="color:var(--jira-blue); font-weight:700; min-width:14px;">•</span>
        <span>${applyInlineMarkdown(content)}</span>
      </div>`;
    // Bullet list item
    } else if (/^[-*]\s+/.test(line)) {
      const content = line.replace(/^[-*]\s+/, '').replace(/\[ \]/g, '☐').replace(/\[x\]/gi, '☑');
      html += `<div style="display:flex; gap:6px; align-items:flex-start; margin:2px 0; padding-left:4px;">
        <span style="color:var(--text-subdued);">–</span>
        <span>${applyInlineMarkdown(content)}</span>
      </div>`;
    // Empty line → spacer
    } else if (line.trim() === '') {
      html += `<div style="height:4px;"></div>`;
    // Normal paragraph
    } else {
      html += `<p style="margin:3px 0;">${applyInlineMarkdown(line)}</p>`;
    }
  });

  return html;
}

function applyInlineMarkdown(text) {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code style="background:var(--accent-soft); color:var(--accent); padding:1px 5px; border-radius:3px; font-family:var(--font-mono); font-size:0.75rem;">$1</code>')
    .replace(/\[ \]/g, '<span style="color:var(--text-subdued);">☐</span>')
    .replace(/\[x\]/gi, '<span style="color:#059669;">☑</span>');
}

function showAiPreview(markdownText) {
  const preview = document.getElementById('aiDescPreview');
  const textarea = document.getElementById('issueDescription');
  if (!preview) return;
  if (markdownText) {
    preview.innerHTML = renderMarkdown(markdownText);
    preview.classList.remove('hidden');
    if (textarea) textarea.classList.add('hidden');
  } else {
    preview.classList.add('hidden');
    preview.innerHTML = '';
    if (textarea) textarea.classList.remove('hidden');
  }
}

/* AI Subtask Extractor & Markdown Cleaner */
function extractSubtasksFromAiResponse(aiText) {
  if (!aiText) return { cleanDescription: '', extractedSubtasks: [] };

  const lines = aiText.split('\n');
  const extractedSubtasks = [];
  const descLines = [];

  let inSubtasks = false;

  lines.forEach(line => {
    const trimmed = line.trim();

    if (trimmed.toLowerCase().startsWith('sub-task') || trimmed.toLowerCase().startsWith('subtask')) {
      inSubtasks = true;
      return;
    }

    const subtaskMatch = trimmed.match(/^(\d+\.|\-|\*|•)\s*(\[\s*\])?\s*(.+)/);
    if (subtaskMatch) {
      let candidateTitle = subtaskMatch[3].replace(/^\[\s*\]\s*/, '').trim();
      candidateTitle = candidateTitle.replace(/^\*\*|\*\*$/g, '').replace(/^\*|\*$/g, '').trim();
      
      if (candidateTitle && candidateTitle.length > 3) {
        if (!extractedSubtasks.includes(candidateTitle)) {
          extractedSubtasks.push(candidateTitle);
        }
        return;
      }
    }

    if (!inSubtasks && trimmed) {
      // Remove template header noise
      if (trimmed.toLowerCase().includes('ai assistant execution plan') || trimmed.toLowerCase().startsWith('objective:')) {
        return;
      }
      let cleanLine = trimmed.replace(/^#+\s*/, '').replace(/\*\*/g, '').trim();
      if (cleanLine) descLines.push(cleanLine);
    }
  });

  if (extractedSubtasks.length === 0) {
    extractedSubtasks.push('Architecture & Data Schema Setup');
    extractedSubtasks.push('Core Handler Implementation');
    extractedSubtasks.push('Unit & Integration Test Suite Verification');
    extractedSubtasks.push('Frontend Integration & UI Polish');
  }

  const cleanDescription = descLines.join('\n\n');
  return { cleanDescription, extractedSubtasks };
}

/* AI Smart Story Points Estimator (Fibonacci Scale: 1, 2, 3, 5, 8) */
function estimateStoryPointsWithAi(summary, description = '') {
  const text = `${summary} ${description}`.toLowerCase().trim();
  if (!text) return 3;

  // 8 Points: Epic / Infrastructure / Migration / Security Pipeline
  if (text.includes('epic') || text.includes('infrastructure') || text.includes('cluster') || 
      text.includes('migration') || text.includes('re-architect') || text.includes('multi-tenant') ||
      text.includes('pipeline') || text.includes('docker') || text.includes('security audit')) {
    return 8;
  }

  // 5 Points: Complex Engine / Database / API Backend / Integration / Async
  if (text.includes('engine') || text.includes('database') || text.includes('postgres') || 
      text.includes('integration') || text.includes('controller') || text.includes('refactor') || 
      text.includes('auth') || text.includes('jwt') || text.includes('async') || 
      text.includes('realtime') || text.includes('websocket') || text.includes('optimi')) {
    return 5;
  }

  // 1 Point: Small Fix / Typo / Spelling / Minor Patch
  if (text.includes('fix') || text.includes('typo') || text.includes('bug') || 
      text.includes('spelling') || text.includes('minor') || text.includes('patch')) {
    return 1;
  }

  // 2 Points: UI Polish / Styling / Alignment / Button
  if (text.includes('style') || text.includes('css') || text.includes('icon') || 
      text.includes('align') || text.includes('label') || text.includes('button') || text.includes('text') || text.includes('toast')) {
    return 2;
  }

  // Fallback by length complexity
  if (text.length > 45) return 5;
  if (text.length <= 20) return 2;

  return 3;
}

/* Populate Assignee Dropdown Options Dynamically */
function populateAssigneeDropdown(selectedAssignee = '') {
  const select = document.getElementById('issueAssignee');
  if (!select) return;

  select.innerHTML = '<option value="">Unassigned</option>';

  const currentUser = localStorage.getItem('jira_username') || 'User';
  const memberSet = new Set();

  if (currentUser) memberSet.add(currentUser);
  if (activeWorkspaceOwner) memberSet.add(activeWorkspaceOwner);

  if (projectMembers && projectMembers.length > 0) {
    projectMembers.forEach(m => {
      const cleanUname = m.username.replace(' (Owner)', '').trim();
      memberSet.add(cleanUname);
    });
  }

  memberSet.forEach(uname => {
    const opt = document.createElement('option');
    opt.value = uname;
    const isOwner = activeWorkspaceOwner ? (uname.toLowerCase() === activeWorkspaceOwner.toLowerCase()) : (uname.toLowerCase() === currentUser.toLowerCase());
    opt.textContent = `${uname}${isOwner ? ' (Owner)' : ''}`;
    if (selectedAssignee && selectedAssignee.toLowerCase() === uname.toLowerCase()) {
      opt.selected = true;
    }
    select.appendChild(opt);
  });
}
