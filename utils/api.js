export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || '/api'
).replace(/\/+$/, '');

// ==================== AUTH HELPERS ====================

// Helper to get auth token
const getAuthToken = () => {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('authToken');
  }
  return null;
};

// Helper to get refresh token
const getRefreshToken = () => {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('refreshToken');
  }
  return null;
};

// Helper to clear auth data
const clearAuthData = () => {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('authToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('userData');
  }
};

// ==================== BANK & CASH API ====================

// Fetch all Admin transactions
export const fetchBankCash = async () => {
  try {
    const result = await authorizedRequest(
      '/bank-cash/admin'
    );

    if (Array.isArray(result)) {
      return result;
    }

    if (Array.isArray(result?.data)) {
      return result.data;
    }

    throw new Error(
      'Invalid Bank & Cash response format.'
    );

  } catch (error) {
    console.error(
      'Failed to fetch Bank & Cash records:',
      error
    );

    throw error;
  }
};


// Create Admin transaction
export const createBankCash = async (payload) => {
  try {
    const transactionData = {
      ...payload,
    };

    // Ownership and source are controlled by backend
    delete transactionData.user;
    delete transactionData.source;

    return await authorizedRequest(
      '/bank-cash/admin',
      {
        method: 'POST',
        body: JSON.stringify(transactionData),
      }
    );

  } catch (error) {
    console.error(
      'Failed to create Admin transaction:',
      error
    );

    return {
      success: false,
      error: error.message,
    };
  }
};


// ==================== ACCOUNTS BANK & CASH API ====================

// Fetch Accounts transactions
export const fetchAccountsBankCash = async () => {
  try {
    const result = await authorizedRequest(
      '/bank-cash/accounts'
    );

    if (Array.isArray(result)) {
      return result;
    }

    if (Array.isArray(result?.data)) {
      return result.data;
    }

    throw new Error(
      'Invalid Accounts transaction response.'
    );

  } catch (error) {
    console.error(
      'Failed to fetch Accounts transactions:',
      error
    );

    throw error;
  }
};


// Create Accounts transaction
export const createAccountsBankCash = async (payload) => {
  try {
    const transactionData = {
      ...payload,
    };

    delete transactionData.user;
    delete transactionData.source;

    return await authorizedRequest(
      '/bank-cash/accounts',
      {
        method: 'POST',
        body: JSON.stringify(transactionData),
      }
    );

  } catch (error) {
    console.error(
      'Failed to create Accounts transaction:',
      error
    );

    return {
      success: false,
      error: error.message,
    };
  }
};

// ==================== AUTHORIZED REQUEST ====================

// Helper for authorized requests
export const authorizedRequest = async (url, options = {}) => {
  const token = getAuthToken();
  const endpoint = url.startsWith('/') ? url : `/${url}`;
  const requestURL = `${API_BASE_URL}${endpoint}`;
  const method = (options.method || 'GET').toUpperCase();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    console.log('[API REQUEST]', method, requestURL);
    const response = await fetch(requestURL, {
      ...options,
      headers,
      cache: 'no-store',
    });
    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
      ? await response.json()
      : await response.text();

    console.log('[API RESPONSE]', method, requestURL, response.status);

    if (response.status === 401) {
      clearAuthData();
      if (typeof window !== 'undefined') window.location.href = '/';
      throw new Error('Session expired. Please login again.');
    }
    if (response.status === 403) {
      throw new Error(data?.error || 'You do not have permission to perform this action.');
    }
    if (response.status === 404) {
      throw new Error(`Route not found: ${method} ${requestURL}${data?.error ? ` - ${data.error}` : ''}`);
    }
    if (!response.ok) {
      throw new Error(data?.error || data?.message || `Request failed (${response.status}): ${method} ${requestURL}`);
    }
    if (contentType.includes('text/html')) {
      throw new Error(`API returned HTML instead of JSON: ${method} ${requestURL}`);
    }
    return data;
  } catch (error) {
    console.error('[API ERROR]', method, requestURL, error.message);
    throw error;
  }
};

// ==================== AUTH FUNCTIONS ====================

export const loginUser = async (
  username,
  password
) => {
  try {
    const response = await fetch(
      `${API_BASE_URL}/auth/login`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username,
          password,
        }),
      }
    );

    const data = await response.json();

    if (data.success) {
      localStorage.setItem(
        'authToken',
        data.data.token
      );

      localStorage.setItem(
        'refreshToken',
        data.data.refreshToken
      );

      localStorage.setItem(
        'userData',
        JSON.stringify(data.data.user)
      );

      return data.data;

    } else {
      throw new Error(
        data.error || 'Login failed'
      );
    }

  } catch (error) {
    console.error('Login error:', error);
    throw error;
  }
};

export const logoutUser = async () => {
  try {
    await authorizedRequest('/auth/logout', {
      method: 'POST',
    });

  } catch (error) {
    console.error('Logout error:', error);

  } finally {
    clearAuthData();

    if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  }
};

export const getCurrentUser = () => {
  if (typeof window !== 'undefined') {
    const userData =
      localStorage.getItem('userData');

    return userData
      ? JSON.parse(userData)
      : null;
  }

  return null;
};

export const isAuthenticated = () => {
  return !!getAuthToken();
};

export const hasPermission = (
  permission
) => {
  const user = getCurrentUser();

  return (
    user?.permissions?.[permission] === true
  );
};

export const hasRole = (role) => {
  const user = getCurrentUser();

  return user?.role === role;
};

// ==================== DONATION API ====================

export const fetchDonations = async () => {
  try {
    const result =
      await authorizedRequest('/donations');

    return result.success
      ? result.data
      : [];

  } catch (error) {
    console.error(
      'Failed to fetch donations:',
      error
    );

    return [];
  }
};

export const createDonation = async (
  donationData
) => {
  try {
    return await authorizedRequest(
      '/donations',
      {
        method: 'POST',
        body: JSON.stringify(
          donationData
        ),
      }
    );

  } catch (error) {
    console.error(
      'Failed to create donation:',
      error
    );

    return {
      success: false,
      error: error.message,
    };
  }
};

// ==================== EXPENSE API ====================

export const fetchExpenses = async () => {
  try {
    const result = await authorizedRequest('/expenses');

    if (Array.isArray(result)) {
      return result;
    }

    if (Array.isArray(result?.data)) {
      return result.data;
    }

    if (Array.isArray(result?.expenses)) {
      return result.expenses;
    }

    return [];

  } catch (error) {
    console.error('Failed to fetch expenses:', error);
    throw error;
  }
};

export const createExpense = async (expenseData) => {
  try {
    const payload = {
      ...expenseData,
      source: expenseData.source,
      panel: expenseData.panel,
    };

    if (!payload.source) {
      throw new Error('Expense source is required.');
    }

    if (!payload.panel) {
      throw new Error('Expense panel is required.');
    }

    return await authorizedRequest('/expenses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

  } catch (error) {
    console.error('Failed to create expense:', error);

    return {
      success: false,
      error: error.message,
    };
  }
};

// ==================== FUNDS API ====================

// Fetch existing fund records
export const fetchFunds = async () => {
  try {
    const result = await authorizedRequest('/funds/admin');

    if (Array.isArray(result)) {
      return result;
    }

    if (Array.isArray(result?.data)) {
      return result.data;
    }

    if (Array.isArray(result?.funds)) {
      return result.funds;
    }

    return [];

  } catch (error) {
    console.error('Error fetching funds:', error);
    throw error;
  }
};

// Create new fund
export const createFund = async (payload) => {
  try {
    const fundData = {
      ...payload,
      source: payload.source || 'admin',
    };

    return await authorizedRequest('/funds', {
      method: 'POST',
      body: JSON.stringify(fundData),
    });

  } catch (error) {
    console.error('Error creating fund:', error);

    return {
      success: false,
      error: error.message,
    };
  }
};


// ==================== STAFF API ====================

export const fetchStaff = async () => {
  try {
    const result =
      await authorizedRequest('/staff');

    return result.success
      ? result.data
      : [];

  } catch (error) {
    console.error(
      'Failed to fetch staff:',
      error
    );

    return [];
  }
};

export const createStaff = async (
  payload
) => {
  try {
    return await authorizedRequest(
      '/staff',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );

  } catch (error) {
    console.error(
      'Failed to create staff:',
      error
    );

    return {
      success: false,
      error: error.message,
    };
  }
};


// ==================== EVENTS/KHATEEB API ====================

export const fetchEventsKhateeb = async () => {
  try {
    const result = await authorizedRequest('/events-khateeb');

    if (Array.isArray(result)) {
      return result;
    }

    return Array.isArray(result?.data) ? result.data : [];

  } catch (error) {
    console.error('Failed to fetch events/khateeb:', error);
    throw error;
  }
};

export const createEventKhateeb = async (payload) => {
  try {
    // Convert Yes/No values into actual Booleans
    const toBoolean = (value) => {
      if (typeof value === 'boolean') return value;

      const normalized = String(value ?? '')
        .trim()
        .toLowerCase();

      if (['yes', 'true', '1'].includes(normalized)) {
        return true;
      }

      if (['no', 'false', '0'].includes(normalized)) {
        return false;
      }

      throw new Error('Please select a valid Yes or No option.');
    };

    const eventData = {
      ...payload,

      needKhateeb: toBoolean(
        payload.needKhateeb ??
        payload['Need Khateeb']
      ),

      needQariTaraweeh: toBoolean(
        payload.needQariTaraweeh ??
        payload['Need Qari Taraweeh']
      ),

      date:
        payload.date ||
        payload.eventDate ||
        payload['Event Date'] ||
        payload['Date'] ||
        payload['*Date'],

      time:
        payload.time ||
        payload.eventTime ||
        payload['Event Time'] ||
        payload['Time'] ||
        payload['*Time'],
    };

    if (!eventData.date) {
      throw new Error('Event date is required.');
    }

    if (!eventData.time) {
      throw new Error('Event time is required.');
    }

    return await authorizedRequest('/events-khateeb', {
      method: 'POST',
      body: JSON.stringify(eventData),
    });

  } catch (error) {
    console.error('Failed to create event/khateeb:', error);

    return {
      success: false,
      error: error.message,
    };
  }
};


// ==================== REPORTS API ====================

export const fetchReports = async () => {
  const result = await authorizedRequest('/reports');
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.reports)) return result.reports;
  throw new Error(result?.error || 'Invalid reports response format.');
};

export const createReport = async (payload) => {
  try {
    return await authorizedRequest('/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch (error) {
    console.error('Error creating report:', error);
    return { success: false, error: error.message };
  }
};


// ==================== VOTERS API ====================

// Fetch all voters from Admin Panel
export const fetchVoters = async () => {
  try {
    const result = await authorizedRequest('/voters/admin');

    if (Array.isArray(result)) {
      return result;
    }

    if (Array.isArray(result?.data)) {
      return result.data;
    }

    if (Array.isArray(result?.voters)) {
      return result.voters;
    }

    throw new Error('Invalid voters response format.');

  } catch (error) {
    console.error('Error fetching voters:', error);
    throw error;
  }
};


// Create new voter from Admin Panel
export const createVoter = async (payload) => {
  try {
    const voterData = {
      ...payload,

      // Required by Voter model
      source: 'admin',
    };

    return await authorizedRequest('/voters/admin', {
      method: 'POST',
      body: JSON.stringify(voterData),
    });

  } catch (error) {
    console.error('Error creating voter:', error);

    return {
      success: false,
      error: error.message,
    };
  }
};


// ==================== ELECTIONS API ====================

// Fetch all Admin elections
export const fetchAdminElections = async () => {
  try {
    const result = await authorizedRequest(
      '/elections/admin'
    );

    if (Array.isArray(result)) {
      return result;
    }

    if (Array.isArray(result?.data)) {
      return result.data;
    }

    throw new Error('Invalid elections response.');

  } catch (error) {
    console.error(
      'Error fetching elections:',
      error
    );

    throw error;
  }
};


// Create Admin Election
export const createElection = async (payload) => {
  try {
    const electionData = {
      ...payload,
      title: payload.title || payload.electionTitle,
      type: payload.type || payload.electionType,
    };

    // Backend controls ownership and source
    delete electionData.user;
    delete electionData.source;

    delete electionData.electionTitle;
    delete electionData.electionType;

    return await authorizedRequest(
      '/elections/admin',
      {
        method: 'POST',
        body: JSON.stringify(electionData),
      }
    );

  } catch (error) {
    console.error(
      'Error creating election:',
      error
    );

    return {
      success: false,
      error: error.message,
    };
  }
};


// Compatibility with existing Admin pages
export const createAdminElection = createElection;


// ==================== COMMITTEE ELECTIONS API ====================

export const fetchCommitteeElections = async () => {
  const result = await authorizedRequest(
    '/elections/committee'
  );

  if (Array.isArray(result)) {
    return result;
  }

  if (Array.isArray(result?.data)) {
    return result.data;
  }

  throw new Error('Invalid committee elections response.');
};


export const createCommitteeElection = async (payload) => {
  try {
    const electionData = {
      ...payload,
      title: payload.title || payload.electionTitle,
      type: payload.type || payload.electionType,
    };

    delete electionData.user;
    delete electionData.source;
    delete electionData.electionTitle;
    delete electionData.electionType;

    return await authorizedRequest(
      '/elections/committee',
      {
        method: 'POST',
        body: JSON.stringify(electionData),
      }
    );

  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
};


// ==================== CANDIDATES API ====================

// Fetch all candidates
export const fetchCandidates = async () => {
  try {
    const result = await authorizedRequest('/candidates/admin');

    if (Array.isArray(result)) {
      return result;
    }

    if (Array.isArray(result?.data)) {
      return result.data;
    }

    if (Array.isArray(result?.candidates)) {
      return result.candidates;
    }

    throw new Error('Invalid candidates response format.');

  } catch (error) {
    console.error('Error fetching candidates:', error);
    throw error;
  }
};


// Create new candidate
export const createCandidate = async (payload) => {
  try {
    // Convert percentage string into number
    const rawPercentage = String(
      payload.votePercentage ?? 0
    ).trim().replace(/%$/, '').trim();

    const votePercentage = Number(rawPercentage);

    // Convert total votes into number
    const totalVotes = Number(payload.totalVotes ?? 0);

    // Validate vote percentage
    if (
      !Number.isFinite(votePercentage) ||
      votePercentage < 0 ||
      votePercentage > 100
    ) {
      throw new Error(
        'Vote percentage must be between 0 and 100.'
      );
    }

    // Validate total votes
    if (
      !Number.isInteger(totalVotes) ||
      totalVotes < 0
    ) {
      throw new Error(
        'Total votes must be a non-negative whole number.'
      );
    }

    const candidateData = {
      ...payload,
      totalVotes,
      votePercentage,
    };

    return await authorizedRequest(
      '/candidates/admin',
      {
        method: 'POST',
        body: JSON.stringify(candidateData),
      }
    );

  } catch (error) {
    console.error('Error creating candidate:', error);

    return {
      success: false,
      error: error.message,
    };
  }
};

// ==================== COMPLAINTS API ====================

export const fetchComplaints =
  async () => {
    try {
      const result =
        await authorizedRequest(
          '/complaints/admin'
        );

      if (Array.isArray(result)) {
        return result;
      }

      return result.success
        ? result.data
        : [];

    } catch (error) {
      console.error(
        'Error fetching complaints:',
        error
      );

      return [];
    }
  };

export const createComplaint =
  async (payload) => {
    try {
      return await authorizedRequest(
        '/complaints/admin',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );

    } catch (error) {
      console.error(
        'Error creating complaint:',
        error
      );

      return {
        success: false,
        error: error.message,
      };
    }
  };

// ==================== USERS & ROLES API ====================

export const fetchUsersRoles =
  async () => {
    try {
      const result =
        await authorizedRequest(
          '/users-roles'
        );

      if (Array.isArray(result)) {
        return result;
      }

      return result.success
        ? result.data
        : [];

    } catch (error) {
      console.error(
        'Error fetching users & roles:',
        error
      );

      return [];
    }
  };

export const createUserRole =
  async (payload) => {
    try {
      return await authorizedRequest(
        '/users-roles',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );

    } catch (error) {
      console.error(
        'Error creating user & role:',
        error
      );

      return {
        success: false,
        error: error.message,
      };
    }
  };

export const updateUserRole =
  async (id, payload) => {
    try {
      return await authorizedRequest(
        `/users-roles/${id}`,
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        }
      );

    } catch (error) {
      console.error(
        'Error updating user & role:',
        error
      );

      return {
        success: false,
        error: error.message,
      };
    }
  };

export const deleteUserRole =
  async (id) => {
    try {
      return await authorizedRequest(
        `/users-roles/${id}`,
        {
          method: 'DELETE',
        }
      );

    } catch (error) {
      console.error(
        'Error deleting user & role:',
        error
      );

      return {
        success: false,
        error: error.message,
      };
    }
  };

// ==================== AUDITS API ====================

export const fetchAudits = async () => {
  try {
    const result =
      await authorizedRequest('/audits');

    if (Array.isArray(result)) {
      return result;
    }

    return result.success
      ? result.data
      : [];

  } catch (error) {
    console.error(
      'Error fetching audits:',
      error
    );

    return [];
  }
};

export const createAudit = async (
  payload
) => {
  try {
    return await authorizedRequest(
      '/audits',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );

  } catch (error) {
    console.error(
      'Error creating audit log:',
      error
    );

    return {
      success: false,
      error: error.message,
    };
  }
};

// ==================== ASSIGNED TOPICS API ====================

export const fetchAssignedTopics =
  async () => {
    try {
      const result =
        await authorizedRequest(
          '/assigned-topics'
        );

      if (Array.isArray(result)) {
        return result;
      }

      return result.success
        ? result.data
        : [];

    } catch (error) {
      console.error(
        'Error fetching assigned topics:',
        error
      );

      return [];
    }
  };

export const createAssignedTopic =
  async (payload) => {
    try {
      return await authorizedRequest(
        '/assigned-topics',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );

    } catch (error) {
      console.error(
        'Error creating assigned topic:',
        error
      );

      return {
        success: false,
        error: error.message,
      };
    }
  };

// ==================== VOTES API ====================

export const createVote = async (
  payload
) => {
  try {
    return await authorizedRequest(
      '/votes',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );

  } catch (error) {
    console.error(
      'Error submitting vote:',
      error
    );

    return {
      success: false,
      error: error.message,
    };
  }
};

// ==================== EVENTS API ====================

export const fetchEvents = async () => {
  try {
    const result =
      await authorizedRequest('/events');

    return result;

  } catch (error) {
    console.error(
      'Error fetching events:',
      error
    );

    return [];
  }
};

export const createEvent = async (
  eventData
) => {
  try {
    return await authorizedRequest(
      '/events',
      {
        method: 'POST',
        body: JSON.stringify(eventData),
      }
    );

  } catch (error) {
    console.error(
      'Error creating event:',
      error
    );

    return {
      success: false,
      error: error.message,
    };
  }
};

// ==================== QURAN CLASSES API ====================

export const fetchQuranClasses =
  async () => {
    try {
      const result =
        await authorizedRequest(
          '/quran-classes'
        );

      return result;

    } catch (error) {
      console.error(
        'Error fetching quran classes:',
        error
      );

      return [];
    }
  };

export const createQuranClass =
  async (payload) => {
    try {
      return await authorizedRequest(
        '/quran-classes',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );

    } catch (error) {
      console.error(
        'Error creating quran class:',
        error
      );

      return {
        success: false,
        error: error.message,
      };
    }
  };

// ==================== ISLAMIC CALENDAR API ====================

export const fetchIslamicCalendar =
  async () => {
    try {
      const result =
        await authorizedRequest(
          '/islamic-calendar'
        );

      if (Array.isArray(result)) {
        return result;
      }

      return result.success
        ? result.data
        : [];

    } catch (error) {
      console.error(
        'Error fetching islamic calendar:',
        error
      );

      return [];
    }
  };

export const createIslamicCalendarEvent =
  async (payload) => {
    try {
      return await authorizedRequest(
        '/islamic-calendar',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );

    } catch (error) {
      console.error(
        'Error creating islamic calendar event:',
        error
      );

      return {
        success: false,
        error: error.message,
      };
    }
  };

// ==================== SERVICE REQUESTS API ====================

export const fetchServiceRequests =
  async () => {
    try {
      const result =
        await authorizedRequest(
          '/service-requests'
        );

      return result;

    } catch (error) {
      console.error(
        'Error fetching service requests:',
        error
      );

      return [];
    }
  };

export const createServiceRequest =
  async (payload) => {
    try {
      return await authorizedRequest(
        '/service-requests',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );

    } catch (error) {
      console.error(
        'Error creating service request:',
        error
      );

      return {
        success: false,
        error: error.message,
      };
    }
  };
  
// ==================== RATINGS API ====================

// Fetch all ratings
export const fetchRatings = async () => {
  try {
    const result = await authorizedRequest('/ratings');

    if (Array.isArray(result)) {
      return result;
    }

    if (Array.isArray(result?.data)) {
      return result.data;
    }

    if (Array.isArray(result?.ratings)) {
      return result.ratings;
    }

    throw new Error('Invalid ratings response format.');

  } catch (error) {
    console.error('Error fetching ratings:', error);
    throw error;
  }
};


// Create new rating
export const createRating = async (payload) => {
  try {
    return await authorizedRequest('/ratings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

  } catch (error) {
    console.error('Error creating rating:', error);

    return {
      success: false,
      error: error.message,
    };
  }
};
