import React, { useState, useEffect } from "react"
import axios from "axios"
import "./App.css"
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet"
import "leaflet/dist/leaflet.css"
import L from "leaflet"
import Lottie from "lottie-react"
import ambulanceAnim from "./animations/ambulance.json"
import CustomCursor from "./CustomCursor"
import { GoogleLogin } from "@react-oauth/google"
import FacebookLogin from "react-facebook-login"

const API_URL = "http://localhost:5000"

function App() {
  const [description, setDescription] = useState("")
  const [severity, setSeverity] = useState(3)
  const [image, setImage] = useState(null)
  const [latitude, setLatitude] = useState("")
  const [longitude, setLongitude] = useState("")
  const [address, setAddress] = useState("")
  const [reporterName, setReporterName] = useState("")
  const [reporterPhone, setReporterPhone] = useState("")
  const [accidents, setAccidents] = useState([])
  const [center] = useState({ lat: 28.4744, lng: 77.504 })
  const [showSplash, setShowSplash] = useState(true)

  const [isAuthed, setIsAuthed] = useState(false)
  const [authMode, setAuthMode] = useState("login")
  const [userRole, setUserRole] = useState(null)

  useEffect(() => {
    const token = localStorage.getItem("accidentAuthToken")
    const role = localStorage.getItem("accidentUserRole")
    if (token) {
      setIsAuthed(true)
      if (role) setUserRole(role)
    }
  }, [])

  useEffect(() => {
    if (!isAuthed) return
    loadAccidents()
  }, [isAuthed])

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 1500)
    return () => clearTimeout(timer)
  }, [])

  const loadAccidents = async () => {
    const res = await axios.get(API_URL + "/api/accidents")
    setAccidents(res.data)
  }

  const handleLogin = async (email, password, setError) => {
    try {
      setError("")
      const res = await axios.post(API_URL + "/api/auth/login", { email, password })
      localStorage.setItem("accidentAuthToken", res.data.token)
      localStorage.setItem("accidentUserRole", res.data.role)
      setUserRole(res.data.role)
      setIsAuthed(true)
    } catch (err) {
      const msg = err.response?.data?.message || "Unable to login"
      setError(msg)
    }
  }

  const handleRegister = async (name, email, password, role, setError, onRegistered) => {
    try {
      setError("")
      await axios.post(API_URL + "/api/auth/register", {
        name,
        email,
        password,
        role,
      })
      onRegistered()
    } catch (err) {
      const msg = err.response?.data?.message || "Unable to register"
      setError(msg)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem("accidentAuthToken")
    localStorage.removeItem("accidentUserRole")
    setUserRole(null)
    setIsAuthed(false)
  }

  const useMyLocation = () => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(p => {
      setLatitude(p.coords.latitude)
      setLongitude(p.coords.longitude)
    })
  }

  const submit = async e => {
    e.preventDefault()
    const form = new FormData()
    form.append("description", description)
    form.append("severity", severity)
    form.append("latitude", latitude)
    form.append("longitude", longitude)
    form.append("address", address)
    form.append("reporterName", reporterName)
    form.append("reporterPhone", reporterPhone)
    if (image) form.append("image", image)
    await axios.post(API_URL + "/api/accidents", form)
    setDescription("")
    setSeverity(3)
    setImage(null)
    setLatitude("")
    setLongitude("")
    setAddress("")
    setReporterName("")
    setReporterPhone("")
    loadAccidents()
  }

  const markerIcon = L.icon({
    iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
    iconSize: [25, 41],
    iconAnchor: [12, 41],
  })

  const totalReports = accidents.length
  const solvedReports = accidents.filter(a => a.status === "resolved").length
  const openReports = totalReports - solvedReports

  const updateStatus = async (id, newStatus, passcode) => {
    try {
      await axios.patch(API_URL + "/api/accidents/" + id + "/status", {
        status: newStatus,
        passcode,
      })
      loadAccidents()
    } catch (err) {
      const msg = err.response?.data?.message || "Unable to update status"
      alert(msg)
    }
  }

  if (showSplash) {
    return (
      <div className="splash">
        <div className="splash-inner">
          <Lottie
            animationData={ambulanceAnim}
            loop
            autoplay
            className="lottie-hero"
          />
          <h1>CitySafe</h1>
          <p>Connecting you instantly to police and hospitals.</p>
        </div>
      </div>
    )
  }

  if (!isAuthed) {
    return (
      <div className="page auth-page">
        <CustomCursor />
        <AuthScreen
          mode={authMode}
          setMode={setAuthMode}
          onLogin={handleLogin}
          onRegister={handleRegister}
        />
      </div>
    )
  }

  return (
    <div className="page">
      <CustomCursor />

      <nav className="top-nav">
        <div className="nav-inner">
          <div className="logo">
            <span className="logo-mark" />
            CitySafe
          </div>
          <div className="nav-links">
            <a href="#how-it-works">How it works</a>
            <a href="#map">Live map</a>
            <a href="#reports">Reports</a>
            <button className="nav-logout" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </div>
      </nav>

      <header className="hero">
        <div className="hero-inner hero-grid">
          <div className="hero-copy">
            <h1>Instant Accident Help</h1>
            <p>
              Report a road accident in seconds so nearby police and hospitals
              can reach the location quickly.
            </p>

            <div className="hero-metrics">
              <div className="hero-badge-live">
                <span className="hero-badge-dot" />
                Live in Ghaziabad
              </div>
              <span className="hero-metric">
                Avg response <strong>4–7 minutes</strong>
              </span>
              <span className="hero-metric">
                Total alerts today <strong>{totalReports}</strong>
              </span>
            </div>

            <p className="hero-steps-inline">
              1. Report crash · 2. Alert responders · 3. Track help
            </p>

            <button className="primary" onClick={useMyLocation}>
              Enable Live Location
            </button>
          </div>
          <div className="hero-animation">
            <Lottie
              animationData={ambulanceAnim}
              loop
              autoplay
              className="lottie-hero"
            />
          </div>
        </div>
      </header>

      <section id="how-it-works" className="steps">
        <div className="steps-inner">
          <div className="step-item">
            <span className="step-number">1</span>
            <h3>Capture accident</h3>
            <p>Take a photo and describe what happened.</p>
          </div>
          <div className="step-item">
            <span className="step-number">2</span>
            <h3>Share live location</h3>
            <p>Turn on GPS so responders see the exact spot.</p>
          </div>
          <div className="step-item">
            <span className="step-number">3</span>
            <h3>Police &amp; ambulance alerted</h3>
            <p>Nearby services receive your report instantly.</p>
          </div>
        </div>
      </section>

      <main className="main">
        <section className="stats-bar">
          <div className="stat">
            <span className="stat-label">Total reports</span>
            <span className="stat-value">{totalReports}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Solved cases</span>
            <span className="stat-value">{solvedReports}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Open cases</span>
            <span className="stat-value">{openReports}</span>
          </div>
        </section>

        <section id="map" className="map-card">
          <h2>Accident map</h2>
          <MapContainer
            center={[center.lat, center.lng]}
            zoom={12}
            style={{ height: "300px", width: "100%", borderRadius: "16px" }}
          >
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {accidents.map(a =>
              a.latitude && a.longitude ? (
                <Marker
                  key={a._id}
                  position={[a.latitude, a.longitude]}
                  icon={markerIcon}
                >
                  <Popup>
                    <strong>{a.description}</strong>
                    <br />
                    Severity: {a.severity}
                    <br />
                    Status: {a.status}
                  </Popup>
                </Marker>
              ) : null
            )}
          </MapContainer>
        </section>

        <section className="form-card">
          <h2>Accident details</h2>
          <form onSubmit={submit}>
            <label>Description</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              required
            />
            <label>Severity (1–5)</label>
            <input
              type="number"
              min="1"
              max="5"
              value={severity}
              onChange={e => setSeverity(e.target.value)}
            />
            <label>Image</label>
            <input
              type="file"
              accept="image/*"
              onChange={e => setImage(e.target.files[0])}
            />
            <label>Address</label>
            <input
              value={address}
              onChange={e => setAddress(e.target.value)}
            />
            <label>Your name</label>
            <input
              value={reporterName}
              onChange={e => setReporterName(e.target.value)}
            />
            <label>Your phone</label>
            <input
              value={reporterPhone}
              onChange={e => setReporterPhone(e.target.value)}
            />
            <button className="primary" type="submit">
              Send Accident Alert
            </button>
          </form>
        </section>

        <section id="reports" className="list-card">
          <h2>Recent reports</h2>
          <div className="reports-scroll">
            <ul>
              {accidents.map(a => (
                <li key={a._id} className={`chip chip-${a.status}`}>
                  <div>
                    <strong>{a.description}</strong>
                    <div>Severity: {a.severity}</div>
                    <div>{new Date(a.createdAt).toLocaleString()}</div>

                    {(userRole === "police" || userRole === "Police station") &&
                      a.status !== "resolved" && (
                        <button
                          className="small-button"
                          type="button"
                          onClick={() => {
                            const passcode = window.prompt(
                              "Enter police passcode to mark as solved:"
                            )
                            if (!passcode) return
                            updateStatus(a._id, "resolved", passcode)
                          }}
                        >
                          Mark as solved
                        </button>
                      )}
                  </div>

                  {a.imageUrl && (
                    <img
                      src={API_URL + a.imageUrl}
                      alt=""
                      className="thumb"
                    />
                  )}
                  <span className={`chip-status-badge ${a.status}`}>
                    {a.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="emergency-bar">
        <div className="emergency-group">
          <span className="emergency-label">National emergency</span>
          <a href="tel:112" className="emergency-link">
            <img
              src="/icons/emergency.png"
              alt="National emergency"
              className="emergency-icon"
            />
            <span>112</span>
          </a>
        </div>
        <div className="emergency-group">
          <span className="emergency-label">Ambulance</span>
          <a href="tel:102" className="emergency-link">
            <img
              src="/icons/ambulance.png"
              alt="Ambulance"
              className="emergency-icon"
            />
            <span>102</span>
          </a>
        </div>
        <div className="emergency-group">
          <span className="emergency-label">Police</span>
          <a href="tel:100" className="emergency-link">
            <img
              src="/icons/police.png"
              alt="Police"
              className="emergency-icon"
            />
            <span>100</span>
          </a>
        </div>
        <div className="emergency-group">
          <span className="emergency-label">Fire</span>
          <a href="tel:101" className="emergency-link">
            <img
              src="/icons/fire.png"
              alt="Fire"
              className="emergency-icon"
            />
            <span>101</span>
          </a>
        </div>
      </footer>
    </div>
  )
}

function AuthScreen({ mode, setMode, onLogin, onRegister }) {
  const [name, setName] = useState("")
  const [role, setRole] = useState("citizen")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [showPassword, setShowPassword] = useState(false)

  const [forgotStep, setForgotStep] = useState("none")
  const [otpEmail, setOtpEmail] = useState("")
  const [otpCode, setOtpCode] = useState("")
  const [otpNewPassword, setOtpNewPassword] = useState("")
  const [otpMessage, setOtpMessage] = useState("")

  const handleSubmit = async e => {
    e.preventDefault()
    setSuccess("")
    setError("")

    if (!email || !password) {
      setError("Email and password are required")
      return
    }
    const emailOk = /\S+@\S+\.\S+/.test(email)
    if (!emailOk) {
      setError("Please enter a valid email")
      return
    }

    if (mode === "login") {
      await onLogin(email, password, setError)
    } else {
      if (!name) {
        setError("Name is required")
        return
      }
      await onRegister(
        name,
        email,
        password,
        role,
        setError,
        () => {
          setSuccess("Registration successful. Please login.")
          setMode("login")
          setPassword("")
        }
      )
    }
  }

  const handleForgotRequest = async e => {
    e.preventDefault()
    setOtpMessage("")
    setError("")
    if (!otpEmail) {
      setOtpMessage("Please enter your email")
      return
    }
    const emailOk = /\S+@\S+\.\S+/.test(otpEmail)
    if (!emailOk) {
      setOtpMessage("Please enter a valid email")
      return
    }
    try {
      const res = await axios.post(API_URL + "/api/auth/forgot", { email: otpEmail })
      setOtpMessage(res.data.message || "OTP sent to your email.")
      setForgotStep("verify")
    } catch (err) {
      const msg = err.response?.data?.message || "Unable to send OTP"
      setOtpMessage(msg)
    }
  }

  const handleForgotVerify = async e => {
    e.preventDefault()
    setOtpMessage("")
    if (!otpEmail || !otpCode || !otpNewPassword) {
      setOtpMessage("Email, OTP and new password are required")
      return
    }
    try {
      const res = await axios.post(API_URL + "/api/auth/reset", {
        email: otpEmail,
        otp: otpCode,
        newPassword: otpNewPassword,
      })
      setOtpMessage(res.data.message || "Password updated.")
      setMode("login")
      setForgotStep("none")
      setEmail(otpEmail)
      setPassword("")
    } catch (err) {
      const msg = err.response?.data?.message || "Unable to reset password"
      setOtpMessage(msg)
    }
  }

  const passwordType = showPassword ? "text" : "password"

  return (
    <div className="auth-hero">
      <div className="auth-overlay">
        <header className="auth-top">
          <div className="auth-logo">CitySafe</div>

          <div className="auth-status">
            <span className="auth-status-dot" />
            <span>Live in Ghaziabad · Servers online</span>
          </div>
        </header>

        <div className="auth-content">
          <div className="auth-copy">
            <h1>
              Care for your city
              <br />
              in real-time
            </h1>
            <p>
              One simple portal where local people, police stations and
              hospitals connect during road accidents to respond faster.
            </p>

            <div className="incident-ticker">
              <span className="incident-dot" />
              <span>
                Minor collision reported in Raj Nagar · responders en‑route
              </span>
            </div>

            <div className="auth-tags">
              <span className="auth-tag citizen">Local citizens</span>
              <span className="auth-tag police">Police</span>
              <span className="auth-tag hospital">Hospitals</span>
            </div>

            <video
              className="auth-hero-image"
              src="/videos/3613664905-preview.mp4"
              autoPlay
              loop
              muted
              playsInline
            >
              Sorry, your browser does not support embedded videos.
            </video>
          </div>

          <div className="auth-card">
            <div className="auth-switch">
              <button
                type="button"
                className={mode === "login" ? "auth-tab active" : "auth-tab"}
                onClick={() => {
                  setMode("login")
                  setError("")
                  setSuccess("")
                  setForgotStep("none")
                  setOtpMessage("")
                }}
              >
                Login
              </button>
              <button
                type="button"
                className={mode === "register" ? "auth-tab active" : "auth-tab"}
                onClick={() => {
                  setMode("register")
                  setError("")
                  setSuccess("")
                  setForgotStep("none")
                  setOtpMessage("")
                }}
              >
                Register
              </button>
            </div>

            {forgotStep === "none" && (
              <>
                <form onSubmit={handleSubmit}>
                  {mode === "register" && (
                    <>
                      <label>Full name</label>
                      <input
                        value={name}
                        onChange={e => setName(e.target.value)}
                        required
                      />

                      <label>Role</label>
                      <select
                        value={role}
                        onChange={e => setRole(e.target.value)}
                        required
                      >
                        <option value="citizen">Citizen</option>
                        <option value="police">Police station</option>
                        <option value="hospital">Hospital</option>
                      </select>
                    </>
                  )}

                  <label>Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                  />

                  <label>Password</label>
                  <div className="password-wrapper">
                    <input
                      type={passwordType}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="password-eye"
                      onClick={() => setShowPassword(p => !p)}
                    >
                      {showPassword ? "🙈" : "👁️"}
                    </button>
                  </div>

                  {error && <p className="error-text">{error}</p>}
                  {success && <p className="success-text">{success}</p>}

                  {mode === "login" && (
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => {
                        setForgotStep("request")
                        setOtpEmail(email)
                        setOtpMessage("")
                      }}
                    >
                      Forgot password?
                    </button>
                  )}

                  <button className="primary auth-submit" type="submit">
                    {mode === "login" ? "Login to dashboard" : "Create account"}
                  </button>
                </form>

                {mode === "login" && (
                  <div style={{ marginTop: 16 }}>
                    <p
                      style={{
                        fontSize: 11,
                        textTransform: "uppercase",
                        letterSpacing: "0.12em",
                        color: "#9ca3af",
                      }}
                    >
                      Or continue with
                    </p>

                    <div className="auth-social-row">
                      <div className="auth-google-button">
                        <GoogleLogin
                          onSuccess={async credentialResponse => {
                            try {
                              const res = await axios.post(
                                API_URL + "/api/auth/google",
                                {
                                  idToken: credentialResponse.credential,
                                }
                              )
                              localStorage.setItem(
                                "accidentAuthToken",
                                res.data.token
                              )
                              localStorage.setItem(
                                "accidentUserRole",
                                res.data.role
                              )
                              window.location.reload()
                            } catch (err) {
                              alert(
                                err.response?.data?.message ||
                                "Unable to login with Google"
                              )
                            }
                          }}
                          onError={() => {
                            alert("Google login failed")
                          }}
                          useOneTap
                        />
                      </div>

                      <FacebookLogin
                        appId={process.env.REACT_APP_FACEBOOK_APP_ID}
                        autoLoad={false}
                        fields="name,email"
                        callback={async response => {
                          try {
                            if (!response.accessToken) {
                              alert("Facebook login failed")
                              return
                            }
                            const res = await axios.post(
                              API_URL + "/api/auth/facebook",
                              {
                                accessToken: response.accessToken,
                              }
                            )
                            localStorage.setItem(
                              "accidentAuthToken",
                              res.data.token
                            )
                            localStorage.setItem(
                              "accidentUserRole",
                              res.data.role
                            )
                            window.location.reload()
                          } catch (err) {
                            alert(
                              err.response?.data?.message ||
                              "Unable to login with Facebook"
                            )
                          }
                        }}
                        render={renderProps => (
                          <button
                            type="button"
                            onClick={renderProps.onClick}
                            className="small-button auth-facebook-button"
                            style={{
                              background: "#1877f2",
                              borderColor: "#1877f2",
                            }}
                          >
                            Continue with Facebook
                          </button>
                        )}
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            {forgotStep === "request" && (
              <form onSubmit={handleForgotRequest}>
                <label>Registered email</label>
                <input
                  type="email"
                  value={otpEmail}
                  onChange={e => setOtpEmail(e.target.value)}
                  required
                />
                {otpMessage && <p className="success-text">{otpMessage}</p>}
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button className="primary auth-submit" type="submit">
                    Send OTP
                  </button>
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => {
                      setForgotStep("none")
                      setOtpMessage("")
                    }}
                  >
                    Back to login
                  </button>
                </div>
              </form>
            )}

            {forgotStep === "verify" && (
              <form onSubmit={handleForgotVerify}>
                <label>Email</label>
                <input
                  type="email"
                  value={otpEmail}
                  onChange={e => setOtpEmail(e.target.value)}
                  required
                />
                <label>OTP</label>
                <input
                  type="text"
                  value={otpCode}
                  onChange={e => setOtpCode(e.target.value)}
                  required
                />
                <label>New password</label>
                <input
                  type="password"
                  value={otpNewPassword}
                  onChange={e => setOtpNewPassword(e.target.value)}
                  required
                />
                {otpMessage && <p className="success-text">{otpMessage}</p>}
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button className="primary auth-submit" type="submit">
                    Reset password
                  </button>
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => {
                      setForgotStep("none")
                      setOtpMessage("")
                    }}
                  >
                    Back to login
                  </button>
                </div>
              </form>
            )}

            <p className="auth-hint">
              Registered citizens can send accident alerts. Police and hospitals
              can receive and act on them for your local area.
            </p>

            <div className="partner-strip">
              <span className="partner-label">Connected with</span>
              <span className="partner-chip police">Ghaziabad Police</span>
              <span className="partner-chip hospital">City hospitals</span>
              <span className="partner-chip fire">Fire &amp; rescue</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default App
