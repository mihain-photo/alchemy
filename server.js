const express = require("express");
const session = require("express-session");
const bodyParser = require("body-parser");
const path = require("path");
const fs = require("fs");
const Database = require("better-sqlite3");

const app = express();
const db = new Database("database.db");

db.exec(`
CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    firstName TEXT,
    lastName TEXT,
    email TEXT,
    imageName TEXT,
    quantity INTEGER,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
)
`);

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));

app.use(
    session({
        secret: "secret123",
        resave: false,
        saveUninitialized: true
    })
);

app.set("view engine", "ejs");

app.use("/Images", express.static(path.join(__dirname, "Images")));

function getImages() {
    return fs.readdirSync("./Images").filter(file =>
        /\.(jpg|jpeg|png|gif|webp)$/i.test(file)
    );
}

app.get("/", (req, res) => {
    res.render("index", {
        images: getImages()
    });
});

app.post("/cart/add", (req, res) => {

    const image = req.body.image;
    const qty = parseInt(req.body.quantity) || 1;

    if (!req.session.cart) {
        req.session.cart = [];
    }

    const existing = req.session.cart.find(i => i.image === image);

    if (existing) {
        existing.quantity = (existing.quantity || 0) + qty;
    } else {
        req.session.cart.push({ image, quantity: qty });
    }

    res.redirect("/cart");
});

app.get("/cart", (req, res) => {
    res.render("cart", {
        cart: req.session.cart || []
    });
});

app.post("/cart/update", (req, res) => {
    const image = req.body.image;
    const qty = parseInt(req.body.quantity);

    req.session.cart = req.session.cart.map(i => {
        if (i.image === image)
            i.quantity = qty;
        return i;
    });

    res.redirect("/cart");
});

app.post("/cart/remove", (req, res) => {
    const image = req.body.image;

    req.session.cart =
        req.session.cart.filter(
            x => x.image !== image
        );

    res.redirect("/cart");
});

app.get("/checkout", (req, res) => {
    res.render("checkout");
});

app.post("/place-order", (req, res) => {

    const { firstName, lastName, email } = req.body;

    const insert = db.prepare(`
      INSERT INTO orders
      (firstName,lastName,email,imageName,quantity)
      VALUES (?,?,?,?,?)
    `);

    (req.session.cart || []).forEach(item => {
        insert.run(
            firstName,
            lastName,
            email,
            item.image,
            item.quantity
        );
    });

    req.session.cart = [];

    res.render("success");
});

app.get("/admin/login", (req, res) => {
    res.render("admin-login");
});

app.post("/admin/login", (req, res) => {

    if (
        req.body.username === "admin" &&
        req.body.password === "admin"
    ) {
        req.session.admin = true;
        return res.redirect("/admin");
    }

    res.redirect("/admin/login");
});

app.get("/admin", (req, res) => {

    if (!req.session.admin)
        return res.redirect("/admin/login");

    const orders = db
      .prepare("SELECT * FROM orders ORDER BY id DESC")
      .all();

    res.render("admin", { orders });
});

app.listen(3000, () =>
    console.log(
        "http://localhost:3000"
    )
);