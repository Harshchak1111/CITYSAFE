const express = require("express")
const mongoose = require("mongoose")
const cors = require("cors")
const multer = require("multer")
const path = require("path")
const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const nodemailer = require("nodemailer")
const { OAuth2Client } = require("google-auth-library")
const fetch = require("node-fetch")
require("dotenv").config()

const app = express()
app.use(cors())
app.use(express.json())
app.use("/uploads", express.static(path.join(__dirname, "uploads")))

mongoose.connect(process.env.MONGO_URI)

// ---------- MAILER (GMAIL) ----------

const mailer = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
    },
})

// ---------- USER MODEL ----------

const userSchema = new mongoose.Schema(
    {
        name: { type: String, required: true },
        email: { type: String, required: true, unique: true },
        passwordHash: { type: String, required: true },
        role: {
            type: String,
            enum: ["citizen", "police", "hospital"],
            default: "citizen",
        },
        resetOtp: String,
        resetOtpExpires: Date,
    },
    { timestamps: true }
)

const User = mongoose.model("User", userSchema)

// ---------- LOGIN HISTORY MODEL ----------

const loginHistorySchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        email: { type: String, required: true },
        success: { type: Boolean, required: true },
        ip: String,
        userAgent: String,
    },
    { timestamps: true }
)

const LoginHistory = mongoose.model("LoginHistory", loginHistorySchema)

// ---------- ACCIDENT MODEL ----------

const accidentSchema = new mongoose.Schema({
    description: String,
    latitude: Number,
    longitude: Number,
    address: String,
    severity: Number,
    imageUrl: String,
    reporterName: String,
    reporterPhone: String,
    status: { type: String, default: "new" },
    createdAt: { type: Date, default: Date.now },
})

const Accident = mongoose.model("Accident", accidentSchema)

// ---------- AUTH ROUTES ----------

// register
app.post("/api/auth/register", async (req, res) => {
    try {
        let { name, email, password, role } = req.body

        if (!name || !email || !password) {
            return res
                .status(400)
                .json({ message: "Name, email and password are required" })
        }

        const existing = await User.findOne({ email })
        if (existing) {
            return res
                .status(409)
                .json({ message: "User already exists with this email" })
        }

        if (role === "Police station") role = "police"

        const passwordHash = await bcrypt.hash(password, 10)

        const user = await User.create({
            name,
            email,
            passwordHash,
            role: role || "citizen",
        })

        const token = jwt.sign(
            { userId: user._id, role: user.role },
            process.env.JWT_SECRET || "dev-secret",
            { expiresIn: "7d" }
        )

        console.log("REGISTER user role ->", user.role)

        res.json({ token, role: user.role })
    } catch (err) {
        console.error("Register error", err)
        res.status(500).json({ message: "Server error while registering" })
    }
})

// login
app.post("/api/auth/login", async (req, res) => {
    try {
        const { email, password } = req.body

        if (!email || !password) {
            return res
                .status(400)
                .json({ message: "Email and password required" })
        }

        const user = await User.findOne({ email })
        const ok = user && (await bcrypt.compare(password, user.passwordHash))

        await LoginHistory.create({
            user: user ? user._id : null,
            email,
            success: !!(user && ok),
            ip: req.ip,
            userAgent: req.headers["user-agent"] || "",
        })

        if (!user || !ok) {
            return res
                .status(401)
                .json({ message: "Incorrect email or password" })
        }

        const token = jwt.sign(
            { userId: user._id, role: user.role },
            process.env.JWT_SECRET || "dev-secret",
            { expiresIn: "7d" }
        )

        console.log("LOGIN user role ->", user.role)

        res.json({ token, role: user.role })
    } catch (err) {
        console.error("Login error", err)
        res.status(500).json({ message: "Server error while logging in" })
    }
})

// ---------- SOCIAL LOGIN ROUTES ----------

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID)

// Google login: expects { idToken }
app.post("/api/auth/google", async (req, res) => {
    try {
        const { idToken } = req.body
        if (!idToken) {
            return res.status(400).json({ message: "Google idToken required" })
        }

        const ticket = await googleClient.verifyIdToken({
            idToken,
            audience: process.env.GOOGLE_CLIENT_ID,
        })
        const payload = ticket.getPayload()
        const email = payload.email
        const name = payload.name || "Google user"

        if (!email) {
            return res.status(400).json({ message: "Google account has no email" })
        }

        let user = await User.findOne({ email })
        if (!user) {
            user = await User.create({
                name,
                email,
                passwordHash: await bcrypt.hash(
                    Math.random().toString(36).slice(2),
                    10
                ),
                role: "citizen",
            })
        }

        const token = jwt.sign(
            { userId: user._id, role: user.role },
            process.env.JWT_SECRET || "dev-secret",
            { expiresIn: "7d" }
        )

        res.json({ token, role: user.role })
    } catch (err) {
        console.error("Google login error", err)
        res.status(500).json({ message: "Unable to login with Google" })
    }
})

// Facebook login: expects { accessToken }
app.post("/api/auth/facebook", async (req, res) => {
    try {
        const { accessToken } = req.body
        if (!accessToken) {
            return res.status(400).json({ message: "Facebook accessToken required" })
        }

        const fbRes = await fetch(
            `https://graph.facebook.com/me?fields=id,name,email&access_token=${accessToken}`
        )
        const fbData = await fbRes.json()

        if (!fbData || fbData.error) {
            return res.status(400).json({ message: "Invalid Facebook token" })
        }

        const email = fbData.email
        const name = fbData.name || "Facebook user"

        if (!email) {
            return res.status(400).json({ message: "Facebook account has no email" })
        }

        let user = await User.findOne({ email })
        if (!user) {
            user = await User.create({
                name,
                email,
                passwordHash: await bcrypt.hash(
                    Math.random().toString(36).slice(2),
                    10
                ),
                role: "citizen",
            })
        }

        const token = jwt.sign(
            { userId: user._id, role: user.role },
            process.env.JWT_SECRET || "dev-secret",
            { expiresIn: "7d" }
        )

        res.json({ token, role: user.role })
    } catch (err) {
        console.error("Facebook login error", err)
        res.status(500).json({ message: "Unable to login with Facebook" })
    }
})

// forgot password: send OTP to Gmail
app.post("/api/auth/forgot", async (req, res) => {
    try {
        const { email } = req.body
        if (!email) return res.status(400).json({ message: "Email is required" })

        const user = await User.findOne({ email })
        if (!user) {
            return res.json({
                message: "If this email is registered, an OTP was sent",
            })
        }

        const otp = Math.floor(100000 + Math.random() * 900000).toString()
        const expires = new Date(Date.now() + 10 * 60 * 1000)

        user.resetOtp = otp
        user.resetOtpExpires = expires
        await user.save()

        const mailOptions = {
            from: process.env.SMTP_FROM || process.env.SMTP_USER,
            to: email,
            subject: "CitySafe password reset code",
            html: `
        <p>Hi ${user.name || ""},</p>
        <p>You requested to reset your CitySafe password.</p>
        <p>Your one-time code is:</p>
        <h2>${otp}</h2>
        <p>This code will expire in 10 minutes.</p>
        <p>If you did not request this, you can ignore this email.</p>
      `,
        }

        await mailer.sendMail(mailOptions)

        res.json({
            message: "OTP sent to your email address.",
        })
    } catch (err) {
        console.error("Forgot password error", err)
        res
            .status(500)
            .json({ message: "Server error while generating OTP" })
    }
})

// reset password
app.post("/api/auth/reset", async (req, res) => {
    try {
        const { email, otp, newPassword } = req.body

        if (!email || !otp || !newPassword) {
            return res
                .status(400)
                .json({ message: "Email, OTP and new password are required" })
        }

        const user = await User.findOne({ email })
        if (
            !user ||
            !user.resetOtp ||
            user.resetOtp !== otp ||
            !user.resetOtpExpires ||
            user.resetOtpExpires < new Date()
        ) {
            return res.status(400).json({ message: "Invalid or expired OTP" })
        }

        user.passwordHash = await bcrypt.hash(newPassword, 10)
        user.resetOtp = undefined
        user.resetOtpExpires = undefined
        await user.save()

        res.json({
            message: "Password updated successfully. Please login with new password.",
        })
    } catch (err) {
        console.error("Reset password error", err)
        res
            .status(500)
            .json({ message: "Server error while resetting password" })
    }
})

// ---------- ACCIDENT ROUTES ----------

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, "uploads")
    },
    filename: function (req, file, cb) {
        const unique = Date.now() + "-" + Math.round(Math.random() * 1e9)
        cb(null, unique + path.extname(file.originalname))
    },
})

const upload = multer({ storage })

app.post("/api/accidents", upload.single("image"), async (req, res) => {
    try {
        const body = req.body
        const accident = new Accident({
            description: body.description,
            latitude: body.latitude,
            longitude: body.longitude,
            address: body.address,
            severity: body.severity,
            reporterName: body.reporterName,
            reporterPhone: body.reporterPhone,
            imageUrl: req.file ? "/uploads/" + req.file.filename : "",
        })
        const saved = await accident.save()
        res.json(saved)
    } catch (e) {
        console.error("Accident create error", e)
        res.status(500).json({ error: "error" })
    }
})

app.get("/api/accidents", async (req, res) => {
    const list = await Accident.find().sort({ createdAt: -1 })
    res.json(list)
})

app.get("/api/accidents/:id", async (req, res) => {
    const item = await Accident.findById(req.params.id)
    if (!item) return res.status(404).json({ error: "not found" })
    res.json(item)
})

// secure status change
app.patch("/api/accidents/:id/status", async (req, res) => {
    try {
        const { status, passcode } = req.body
        const expected = process.env.POLICE_PASSCODE || "1234"

        if (passcode !== expected) {
            return res.status(403).json({ message: "Invalid police passcode" })
        }

        const item = await Accident.findByIdAndUpdate(
            req.params.id,
            { status },
            { new: true }
        )
        res.json(item)
    } catch (err) {
        console.error("Status update error", err)
        res
            .status(500)
            .json({ message: "Server error while updating status" })
    }
})

// ---------- START SERVER ----------

const port = process.env.PORT || 5000
app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`)
})



