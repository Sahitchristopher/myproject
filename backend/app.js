const express = require("express");
const app = express();

app.use(express.json());

// In-memory database
let items = [];

/* =========================
   HEALTH CHECK
========================= */
app.get("/health", (req, res) => {
  res.json({ status: "OK" });
});

/* =========================
   CREATE (POST)
========================= */
app.post("/api/items", (req, res) => {
  const newItem = {
    id: items.length,
    ...req.body,
  };

  items.push(newItem);

  res.json({
    message: "Item created",
    item: newItem,
  });
});

/* =========================
   READ ALL (GET)
========================= */
app.get("/api/items", (req, res) => {
  res.json(items);
});

/* =========================
   READ SINGLE ITEM
========================= */
app.get("/api/items/:id", (req, res) => {
  const item = items.find((i) => i.id == req.params.id);

  if (!item) {
    return res.status(404).json({ message: "Item not found" });
  }

  res.json(item);
});

/* =========================
   UPDATE (PUT)
========================= */
app.put("/api/items/:id", (req, res) => {
  const index = items.findIndex((i) => i.id == req.params.id);

  if (index === -1) {
    return res.status(404).json({ message: "Item not found" });
  }

  items[index] = {
    id: Number(req.params.id),
    ...req.body,
  };

  res.json({
    message: "Item updated",
    item: items[index],
  });
});

/* =========================
   DELETE
========================= */
app.delete("/api/items/:id", (req, res) => {
  const index = items.findIndex((i) => i.id == req.params.id);

  if (index === -1) {
    return res.status(404).json({ message: "Item not found" });
  }

  const deleted = items.splice(index, 1);

  res.json({
    message: "Item deleted",
    item: deleted[0],
  });
});

module.exports = app;
