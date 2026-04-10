import React, { useState, useEffect, createContext, useContext } from "react";
import { BrowserRouter as Router, Routes, Route, Link, Navigate, useNavigate } from "react-router-dom";
import { initializeApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "firebase/auth";
import { getFirestore, doc, setDoc, getDoc } from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";

// ==================== FIREBASE CONFIGURATION ====================
const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY || "YOUR_API_KEY",
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN || "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID || "YOUR_PROJECT_ID",
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET || "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID || "YOUR_SENDER_ID",
  appId: process.env.REACT_APP_FIREBASE_APP_ID || "YOUR_APP_ID"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

// ==================== AUTH CONTEXT ====================
const AuthContext = createContext(null);

const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        // Fetch additional user data from Firestore
        const userDoc = await getDoc(doc(db, "users", user.uid));
        if (userDoc.exists()) {
          setUserData(userDoc.data());
        } else {
          setUserData({ email: user.email, createdAt: new Date() });
        }
      } else {
        setUserData(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const login = async (email, password) => {
    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      return { success: true, user: result.user };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const signup = async (email, password, displayName) => {
    try {
      const result = await createUserWithEmailAndPassword(auth, email, password);
      // Create user document in Firestore
      await setDoc(doc(db, "users", result.user.uid), {
        email: email,
        displayName: displayName || email.split('@')[0],
        createdAt: new Date().toISOString(),
        subscriptionStatus: "free",
        websites: []
      });
      return { success: true, user: result.user };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  return (
    <AuthContext.Provider value={{ user, userData, loading, login, signup, logout }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

// ==================== PROTECTED ROUTE COMPONENT ====================
const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  
  if (loading) return <LoadingSpinner />;
  
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  
  return children;
};

// ==================== LOADING SPINNER ====================
const LoadingSpinner = () => (
  <div style={styles.loadingContainer}>
    <div style={styles.spinner}></div>
    <p>جاري التحميل...</p>
  </div>
);

// ==================== HOME PAGE ====================
const Home = () => {
  const { user } = useAuth();
  
  return (
    <div style={styles.homeContainer}>
      <nav style={styles.navbar}>
        <div style={styles.logo}>🚀 LaunchSite SaaS</div>
        <div>
          {user ? (
            <Link to="/dashboard" style={styles.navButton}>لوحة التحكم</Link>
          ) : (
            <>
              <Link to="/login" style={styles.navButton}>تسجيل الدخول</Link>
              <Link to="/signup" style={{...styles.navButton, ...styles.primaryButton}}>ابدأ الآن</Link>
            </>
          )}
        </div>
      </nav>
      
      <div style={styles.heroSection}>
        <h1 style={styles.heroTitle}>🚀 أنشئ موقعك الاحترافي خلال دقائق</h1>
        <p style={styles.heroSubtitle}>منصة متكاملة لإنشاء وإدارة المواقع الإلكترونية بسهولة</p>
        <div style={styles.featuresGrid}>
          {features.map((feature, index) => (
            <div key={index} style={styles.featureCard}>
              <div style={styles.featureIcon}>{feature.icon}</div>
              <h3 style={styles.featureTitle}>{feature.title}</h3>
              <p style={styles.featureDescription}>{feature.description}</p>
            </div>
          ))}
        </div>
        {!user && (
          <Link to="/signup" style={styles.ctaButton}>
            ابدأ الآن مجاناً
          </Link>
        )}
      </div>
    </div>
  );
};

const features = [
  { icon: "🎨", title: "تصميم احترافي", description: "قوالب جاهزة وقابلة للتخصيص" },
  { icon: "⚡", title: "أداء سريع", description: "تحميل فائق السرعة لموقعك" },
  { icon: "🔒", title: "أمان تام", description: "حماية متقدمة لبياناتك" },
  { icon: "📱", title: "متجاوب بالكامل", description: "يعمل على جميع الأجهزة" }
];

// ==================== LOGIN PAGE ====================
const Login = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    
    const result = await login(email, password);
    if (result.success) {
      navigate("/dashboard");
    } else {
      setError(result.error);
    }
    setLoading(false);
  };

  return (
    <div style={styles.authContainer}>
      <div style={styles.authCard}>
        <h2 style={styles.authTitle}>تسجيل الدخول</h2>
        <form onSubmit={handleSubmit} style={styles.authForm}>
          {error && <div style={styles.errorMessage}>{error}</div>}
          <input
            type="email"
            placeholder="البريد الإلكتروني"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={styles.authInput}
            required
          />
          <input
            type="password"
            placeholder="كلمة المرور"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={styles.authInput}
            required
          />
          <button type="submit" disabled={loading} style={styles.authButton}>
            {loading ? "جاري التسجيل..." : "تسجيل الدخول"}
          </button>
        </form>
        <p style={styles.authFooter}>
          ليس لديك حساب؟ <Link to="/signup" style={styles.authLink}>إنشاء حساب جديد</Link>
        </p>
      </div>
    </div>
  );
};

// ==================== SIGNUP PAGE ====================
const Signup = () => {
  const navigate = useNavigate();
  const { signup } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    
    if (password !== confirmPassword) {
      setError("كلمات المرور غير متطابقة");
      return;
    }
    
    if (password.length < 6) {
      setError("كلمة المرور يجب أن تكون 6 أحرف على الأقل");
      return;
    }
    
    setLoading(true);
    const result = await signup(email, password, displayName);
    
    if (result.success) {
      navigate("/dashboard");
    } else {
      setError(result.error);
    }
    setLoading(false);
  };

  return (
    <div style={styles.authContainer}>
      <div style={styles.authCard}>
        <h2 style={styles.authTitle}>إنشاء حساب جديد</h2>
        <form onSubmit={handleSubmit} style={styles.authForm}>
          {error && <div style={styles.errorMessage}>{error}</div>}
          <input
            type="text"
            placeholder="الاسم (اختياري)"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            style={styles.authInput}
          />
          <input
            type="email"
            placeholder="البريد الإلكتروني"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={styles.authInput}
            required
          />
          <input
            type="password"
            placeholder="كلمة المرور"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={styles.authInput}
            required
          />
          <input
            type="password"
            placeholder="تأكيد كلمة المرور"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            style={styles.authInput}
            required
          />
          <button type="submit" disabled={loading} style={styles.authButton}>
            {loading ? "جاري الإنشاء..." : "إنشاء حساب"}
          </button>
        </form>
        <p style={styles.authFooter}>
          لديك حساب بالفعل؟ <Link to="/login" style={styles.authLink}>تسجيل الدخول</Link>
        </p>
      </div>
    </div>
  );
};

// ==================== DASHBOARD PAGE ====================
const Dashboard = () => {
  const { user, userData, logout } = useAuth();
  const navigate = useNavigate();
  const [websites, setWebsites] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newSiteName, setNewSiteName] = useState("");

  useEffect(() => {
    // Load user's websites from Firestore
    const loadWebsites = async () => {
      if (user) {
        const userDoc = await getDoc(doc(db, "users", user.uid));
        if (userDoc.exists() && userDoc.data().websites) {
          setWebsites(userDoc.data().websites);
        }
      }
    };
    loadWebsites();
  }, [user]);

  const handleCreateSite = async () => {
    if (!newSiteName.trim()) return;
    
    const newSite = {
      id: Date.now().toString(),
      name: newSiteName,
      url: `/site/${Date.now()}`,
      createdAt: new Date().toISOString(),
      status: "active"
    };
    
    const updatedWebsites = [...websites, newSite];
    setWebsites(updatedWebsites);
    
    // Save to Firestore
    await setDoc(doc(db, "users", user.uid), {
      ...userData,
      websites: updatedWebsites
    }, { merge: true });
    
    setNewSiteName("");
    setShowCreateModal(false);
  };

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  return (
    <div style={styles.dashboardContainer}>
      <nav style={styles.dashboardNav}>
        <div style={styles.logo}>🚀 لوحة التحكم</div>
        <div style={styles.navActions}>
          <span style={styles.userEmail}>{user?.email}</span>
          <button onClick={handleLogout} style={styles.logoutButton}>تسجيل خروج</button>
        </div>
      </nav>
      
      <div style={styles.dashboardContent}>
        <div style={styles.dashboardHeader}>
          <h1>مرحباً {userData?.displayName || user?.email?.split('@')[0]}! 👋</h1>
          <button onClick={() => setShowCreateModal(true)} style={styles.createButton}>
            + إنشاء موقع جديد
          </button>
        </div>
        
        <div style={styles.statsGrid}>
          <div style={styles.statCard}>
            <div style={styles.statValue}>{websites.length}</div>
            <div style={styles.statLabel}>المواقع المنشأة</div>
          </div>
          <div style={styles.statCard}>
            <div style={styles.statValue}>{userData?.subscriptionStatus === "premium" ? "مميز" : "مجاني"}</div>
            <div style={styles.statLabel}>نوع الاشتراك</div>
          </div>
        </div>
        
        <h2 style={styles.sitesTitle}>مواقعي</h2>
        <div style={styles.sitesGrid}>
          {websites.length === 0 ? (
            <div style={styles.emptyState}>
              <p>لم تقم بإنشاء أي موقع بعد</p>
              <button onClick={() => setShowCreateModal(true)} style={styles.emptyStateButton}>
                أنشئ موقعك الأول
              </button>
            </div>
          ) : (
            websites.map(site => (
              <div key={site.id} style={styles.siteCard}>
                <div style={styles.siteIcon}>🌐</div>
                <h3 style={styles.siteName}>{site.name}</h3>
                <p style={styles.siteDate}>تم الإنشاء: {new Date(site.createdAt).toLocaleDateString('ar-EG')}</p>
                <div style={styles.siteActions}>
                  <button style={styles.siteButton}>تعديل</button>
                  <button style={styles.siteButton}>معاينة</button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      
      {showCreateModal && (
        <div style={styles.modalOverlay} onClick={() => setShowCreateModal(false)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h3 style={styles.modalTitle}>إنشاء موقع جديد</h3>
            <input
              type="text"
              placeholder="اسم الموقع"
              value={newSiteName}
              onChange={(e) => setNewSiteName(e.target.value)}
              style={styles.modalInput}
              autoFocus
            />
            <div style={styles.modalActions}>
              <button onClick={() => setShowCreateModal(false)} style={styles.modalCancel}>إلغاء</button>
              <button onClick={handleCreateSite} style={styles.modalConfirm}>إنشاء</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ==================== SUCCESS PAGE ====================
const Success = () => {
  const navigate = useNavigate();
  
  useEffect(() => {
    const timer = setTimeout(() => {
      navigate("/dashboard");
    }, 3000);
    return () => clearTimeout(timer);
  }, [navigate]);
  
  return (
    <div style={styles.successContainer}>
      <div style={styles.successCard}>
        <div style={styles.successIcon}>✅</div>
        <h1 style={styles.successTitle}>تم بنجاح!</h1>
        <p style={styles.successMessage}>تمت العملية بنجاح. جاري تحويلك إلى لوحة التحكم...</p>
      </div>
    </div>
  );
};

// ==================== MAIN APP ====================
const App = () => {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/dashboard" element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          } />
          <Route path="/success" element={
            <ProtectedRoute>
              <Success />
            </ProtectedRoute>
          } />
        </Routes>
      </AuthProvider>
    </Router>
  );
};

// ==================== STYLES ====================
const styles = {
  // Loading styles
  loadingContainer: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    height: '100vh',
    backgroundColor: '#0f172a',
    color: 'white'
  },
  spinner: {
    width: '50px',
    height: '50px',
    border: '4px solid rgba(255,255,255,0.3)',
    borderTop: '4px solid #22c55e',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite'
  },
  
  // Home page styles
  homeContainer: {
    minHeight: '100vh',
    backgroundColor: '#0f172a',
    color: 'white'
  },
  navbar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '20px 50px',
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    borderBottom: '1px solid #334155'
  },
  logo: {
    fontSize: '24px',
    fontWeight: 'bold',
    color: '#22c55e'
  },
  navButton: {
    color: 'white',
    textDecoration: 'none',
    marginLeft: '20px',
    padding: '10px 20px',
    borderRadius: '8px',
    transition: 'all 0.3s'
  },
  primaryButton: {
    backgroundColor: '#22c55e',
    color: 'white'
  },
  heroSection: {
    textAlign: 'center',
    padding: '80px 20px'
  },
  heroTitle: {
    fontSize: '48px',
    marginBottom: '20px',
    background: 'linear-gradient(135deg, #22c55e, #3b82f6)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent'
  },
  heroSubtitle: {
    fontSize: '20px',
    color: '#94a3b8',
    marginBottom: '60px'
  },
  featuresGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
    gap: '30px',
    maxWidth: '1200px',
    margin: '0 auto 60px',
    padding: '0 20px'
  },
  featureCard: {
    backgroundColor: '#1e293b',
    padding: '30px',
    borderRadius: '15px',
    textAlign: 'center',
    transition: 'transform 0.3s'
  },
  featureIcon: {
    fontSize: '48px',
    marginBottom: '20px'
  },
  featureTitle: {
    fontSize: '20px',
    marginBottom: '10px',
    color: '#22c55e'
  },
  featureDescription: {
    color: '#94a3b8'
  },
  ctaButton: {
    display: 'inline-block',
    padding: '15px 40px',
    backgroundColor: '#22c55e',
    color: 'white',
    textDecoration: 'none',
    borderRadius: '50px',
    fontSize: '18px',
    fontWeight: 'bold',
    transition: 'transform 0.3s, box-shadow 0.3s'
  },
  
  // Auth styles
  authContainer: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: '100vh',
    backgroundColor: '#0f172a'
  },
  authCard: {
    backgroundColor: '#1e293b',
    padding: '40px',
    borderRadius: '20px',
    width: '100%',
    maxWidth: '400px',
    boxShadow: '0 10px 40px rgba(0,0,0,0.3)'
  },
  authTitle: {
    color: 'white',
    textAlign: 'center',
    marginBottom: '30px',
    fontSize: '28px'
  },
  authForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '15px'
  },
  authInput: {
    padding: '12px 15px',
    borderRadius: '10px',
    border: '1px solid #334155',
    backgroundColor: '#0f172a',
    color: 'white',
    fontSize: '16px',
    outline: 'none',
    transition: 'border-color 0.3s'
  },
  authButton: {
    padding: '12px',
    borderRadius: '10px',
    border: 'none',
    backgroundColor: '#22c55e',
    color: 'white',
    fontSize: '16px',
    fontWeight: 'bold',
    cursor: 'pointer',
    transition: 'background-color 0.3s'
  },
  errorMessage: {
    backgroundColor: '#dc2626',
    color: 'white',
    padding: '10px',
    borderRadius: '8px',
    fontSize: '14px',
    textAlign: 'center'
  },
  authFooter: {
    textAlign: 'center',
    marginTop: '20px',
    color: '#94a3b8'
  },
  authLink: {
    color: '#22c55e',
    textDecoration: 'none'
  },
  
  // Dashboard styles
  dashboardContainer: {
    minHeight: '100vh',
    backgroundColor: '#0f172a'
  },
  dashboardNav: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '20px 50px',
    backgroundColor: '#1e293b',
    borderBottom: '1px solid #334155'
  },
  navActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '20px'
  },
  userEmail: {
    color: '#94a3b8'
  },
  logoutButton: {
    padding: '8px 16px',
    backgroundColor: '#dc2626',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    transition: 'background-color 0.3s'
  },
  dashboardContent: {
    maxWidth: '1200px',
    margin: '0 auto',
    padding: '40px 20px'
  },
  dashboardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '40px',
    flexWrap: 'wrap',
    gap: '20px'
  },
  createButton: {
    padding: '12px 24px',
    backgroundColor: '#22c55e',
    color: 'white',
    border: 'none',
    borderRadius: '10px',
    cursor: 'pointer',
    fontSize: '16px',
    fontWeight: 'bold'
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '20px',
    marginBottom: '40px'
  },
  statCard: {
    backgroundColor: '#1e293b',
    padding: '25px',
    borderRadius: '15px',
    textAlign: 'center'
  },
  statValue: {
    fontSize: '32px',
    fontWeight: 'bold',
    color: '#22c55e',
    marginBottom: '10px'
  },
  statLabel: {
    color: '#94a3b8'
  },
  sitesTitle: {
    color: 'white',
    marginBottom: '20px',
    fontSize: '24px'
  },
  sitesGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: '20px'
  },
  siteCard: {
    backgroundColor: '#1e293b',
    padding: '20px',
    borderRadius: '15px',
    textAlign: 'center',
    transition: 'transform 0.3s'
  },
  siteIcon: {
    fontSize: '48px',
    marginBottom: '15px'
  },
  siteName: {
    color: 'white',
    marginBottom: '10px',
    fontSize: '18px'
  },
  siteDate: {
    color: '#94a3b8',
    fontSize: '12px',
    marginBottom: '15px'
  },
  siteActions: {
    display: 'flex',
    gap: '10px',
    justifyContent: 'center'
  },
  siteButton: {
    padding: '8px 16px',
    backgroundColor: '#3b82f6',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer'
  },
  emptyState: {
    textAlign: 'center',
    padding: '60px',
    backgroundColor: '#1e293b',
    borderRadius: '15px',
    color: '#94a3b8'
  },
  emptyStateButton: {
    marginTop: '20px',
    padding: '12px 24px',
    backgroundColor: '#22c55e',
    color: 'white',
    border: 'none',
    borderRadius: '10px',
    cursor: 'pointer'
  },
  
  // Modal styles
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000
  },
  modal: {
    backgroundColor: '#1e293b',
    padding: '30px',
    borderRadius: '20px',
    width: '90%',
    maxWidth: '400px'
  },
  modalTitle: {
    color: 'white',
    marginBottom: '20px',
    fontSize: '24px'
  },
  modalInput: {
    width: '100%',
    padding: '12px',
    borderRadius: '10px',
    border: '1px solid #334155',
    backgroundColor: '#0f172a',
    color: 'white',
    marginBottom: '20px',
    fontSize: '16px'
  },
  modalActions: {
    display: 'flex',
    gap: '10px',
    justifyContent: 'flex-end'
  },
  modalCancel: {
    padding: '10px 20px',
    backgroundColor: '#475569',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer'
  },
  modalConfirm: {
    padding: '10px 20px',
    backgroundColor: '#22c55e',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer'
  },
  
  // Success page styles
  successContainer: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: '100vh',
    backgroundColor: '#0f172a'
  },
  successCard: {
    textAlign: 'center',
    backgroundColor: '#1e293b',
    padding: '50px',
    borderRadius: '20px'
  },
  successIcon: {
    fontSize: '64px',
    marginBottom: '20px'
  },
  successTitle: {
    color: '#22c55e',
    marginBottom: '15px'
  },
  successMessage: {
    color: '#94a3b8'
  }
};

// Add animation keyframes
const styleSheet = document.createElement("style");
styleSheet.textContent = `
  @keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
  
  button:hover, a:hover {
    transform: translateY(-2px);
    box-shadow: 0 5px 20px rgba(34, 197, 94, 0.3);
  }
  
  input:focus {
    border-color: #22c55e !important;
  }
  
  * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Tahoma', 'Roboto', sans-serif;
  }
  
  body {
    direction: rtl;
  }
`;
document.head.appendChild(styleSheet);

export default App;