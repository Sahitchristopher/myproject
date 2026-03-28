const express = require("express");
const cors = require("cors");
require("dotenv").config();

const pool = require("./db");

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const client = require("prom-client");

const app = express();
app.use(cors());
app.use(express.json());

/* =========================
   PROMETHEUS METRICS
========================= */
client.collectDefaultMetrics();

app.get("/metrics", async (req, res) => {
  res.set("Content-Type", client.register.contentType);
  res.end(await client.register.metrics());
});

/* =========================
   HEALTH CHECK
========================= */
app.get("/api/health", (req, res) => {
  res.send("OK");
});

/* =========================
   CREATE TABLE (UPDATED)
========================= */
pool.query(`
  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100),
    email VARCHAR(100) UNIQUE,
    password TEXT
  );
`);

/* =========================
   JWT MIDDLEWARE
========================= */
const verifyToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];

  if (!authHeader) {
    return res.status(403).json({ message: "No token provided" });
  }

  const token = authHeader.split(" ")[1];

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: "Invalid token" });
    }

    req.user = user;
    next();
  });
};

/* =========================
   AUTH APIs
========================= */

// REGISTER
app.post("/api/register", async (req, res) => {
  const { name, email, password } = req.body;

  try {
    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await pool.query(
      "INSERT INTO users (name, email, password) VALUES ($1,$2,$3) RETURNING id,name,email",
      [name, email, hashedPassword]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);

    if (err.code === "23505") {
      return res.status(400).json({ message: "Email already exists" });
    }

    res.status(500).json({ error: "Registration failed" });
  }
});

// LOGIN
app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const result = await pool.query(
      "SELECT * FROM users WHERE email=$1",
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ message: "User not found" });
    }

    const user = result.rows[0];

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({ message: "Invalid password" });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    res.json({ token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Login failed" });
  }
});

/* =========================
   PROTECTED CRUD APIs
========================= */

// CREATE USER
app.post("/api/users", verifyToken, async (req, res) => {
  const { name, email, password } = req.body;

  const hashedPassword = password
    ? await bcrypt.hash(password, 10)
    : null;

  const result = await pool.query(
    "INSERT INTO users (name, email, password) VALUES ($1,$2,$3) RETURNING id,name,email",
    [name, email, hashedPassword]
  );

  res.json(result.rows[0]);
});

// GET USERS
app.get("/api/users", verifyToken, async (req, res) => {
  const result = await pool.query(
    "SELECT id,name,email FROM users"
  );
  res.json(result.rows);
});

// UPDATE USER
app.put("/api/users/:id", verifyToken, async (req, res) => {
  const { name, email } = req.body;

  const result = await pool.query(
    "UPDATE users SET name=$1, email=$2 WHERE id=$3 RETURNING id,name,email",
    [name, email, req.params.id]
  );

  res.json(result.rows[0]);
});

// DELETE USER
app.delete("/api/users/:id", verifyToken, async (req, res) => {
  await pool.query("DELETE FROM users WHERE id=$1", [req.params.id]);
  res.json({ message: "Deleted" });
});

/* =========================
   ROOT
========================= */
app.get("/", (req, res) => {
  res.send("Backend is running");
});

/* =========================
   START SERVER
========================= */
app.listen(5000, "0.0.0.0", () => {
  console.log("Server running on 5000");
});
