//--APPLICATION SETUP--//
//Set up express, bodyparser and EJS
const express = require('express');
const app = express();

//Listen on port 3000
const port = 3000;
var bodyParser = require("body-parser");

//Packages to handle authentication
//bcrypt for password hashing, cookie-parser to read cookies used for session management
//crypto to generate random session IDs
const bcrypt = require("bcrypt");
const cookieParser = require("cookie-parser");
const crypto = require("crypto");

//App middleware setup
//Middleware to parse cookies and form data
//Set view engine to EJS
//Set static folder for serving CSS, client-side JS, images etc.
app.use(cookieParser());
app.use(bodyParser.urlencoded({ extended: true }));
app.set('view engine', 'ejs');
app.use(express.static(__dirname + '/public'));

//--DATABASE SETUP - SQLITE3 --//
//Items in the global namespace are accessible throught out the node application
const sqlite3 = require('sqlite3').verbose();
global.db = new sqlite3.Database('./database.db',function(err){
    if(err){
        console.error(err);
        process.exit(1); // bail out we can't connect to the DB
    } else {
        console.log("Database connected");
        global.db.run("PRAGMA foreign_keys=ON"); // tell SQLite to pay attention to foreign key constraints
    }
});

//--AUTHENTICATION ROUTES AND MIDDLEWARE--//
//Authenticate the single admin teacher, input: username and password
app.post("/login", (req, res) => {
  //parse from login form
  const username = req.body.username;   
  const loginPassword = req.body.password;

  //Basic validation in case empty form submitted
  if (!username || !loginPassword) {
    return res.status(400).send("Missing username or password.");
  }

  //Get the admin row from the database
  const sql = "SELECT * FROM admin WHERE username = ?";

  //Process database result
  db.get(sql, [username], (err, adminRow) => {
    if (err) {
      console.error("DB error during login:", err);
      return res.status(500).send("Database error.");
    }

    //If no admin found
    if (!adminRow) {
      return res.status(401).send("Invalid credentials.");
    }

    //Compare plaintext password vs stored bcrypt hash
    bcrypt.compare(loginPassword, adminRow.password_hash, (err, match) => {
      if (err) {
        console.error("bcrypt compare error:", err);
        return res.status(500).send("Server error.");
      }

      if (!match) {
        return res.status(401).send("Invalid credentials.");
      }

      //Create a session, store session_id in DB & set cookie
      const sessionId = crypto.randomUUID();
      const insertSessionSql = `
        INSERT INTO sessions (session_id, admin_id, expires_at)
        VALUES (?, ?, datetime('now', '+1 day'))
      `;

      db.run(insertSessionSql, [sessionId, adminRow.id], (err) => {
        if (err) {
          console.error("DB error creating session:", err);
          return res.status(500).send("Failed to create session.");
        }

        //Set cookie in browser
        res.cookie("session_id", sessionId, {
          httpOnly: true,
          sameSite: "lax",
          secure: true,
        });

        //Redirect to protected teacher page
        return res.redirect("/teacher-events");
      });
    });
  });
});

//Session middleware to load admin from session cookie
function loadAdminFromSession(req, res, next) {
  const sessionId = req.cookies.session_id;

  //Not logged in
  if (!sessionId) {
    req.admin = null;
    return next();
  }
  //Lookup session in DB
  const sql =   `SELECT a.id, a.username
                FROM sessions s
                JOIN admin a ON a.id = s.admin_id
                WHERE s.session_id = ?
                AND s.expires_at > datetime('now')`;
  
    db.get(sql, [sessionId], (err, row) => {
    if (err) {
      console.error("Session lookup error:", err);
      req.admin = null;
      return next();
    }

    req.admin = row || null;
    return next();
  });
}

//Middleware to protect teacher pages
function requireAdmin(req, res, next) {
  if (!req.admin) {
    return res.redirect("/login");
  }
  next();
}

//Use the session loading middleware for all routes
app.use(loadAdminFromSession);

//Admin logout route
app.post("/logout", requireAdmin, (req, res) => {
  const sessionId = req.cookies.session_id;

  //Delete session from DB
  db.run("DELETE FROM sessions WHERE session_id = ?", [sessionId], (err) => {
    if (err) {
      console.error("Logout error:", err);
      return res.status(500).send("Failed to logout.");
    }
    //Clear cookie and redirect to login page
    res.clearCookie("session_id");
    return res.redirect("/login");
  });
});

//Handles Student Registration
//Input: name, email, password, confirm password
app.post("/student-register", async (req, res) => {
  const { name, email, password, confirmPassword } = req.body;
  //Throws error if passwords do not match
  if (password !== confirmPassword) return res.status(400).send("Passwords do not match.");

  //Basic validation backend side
  if (!name || !email || !password) {
    return res.status(400).send("Missing required fields.");
  }

  //Password length rule backend side
  if (password.length < 6) {
    return res.status(400).send("Password must be at least 6 characters.");
  }

  try {
    //Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    //Insert student (email must be unique)
    const sql =   `INSERT INTO students (name, email, password_hash)
                  VALUES (?, ?, ?)`;

    //Insert student credentials into database
    db.run(sql, [name.trim(), email.trim().toLowerCase(), passwordHash], function (err) {
      if (err) {
        // SQLite unique constraint error if email already exists
        if (err.code === "SQLITE_CONSTRAINT") {
          return res.status(409).send("Email already registered.");
        }
        console.error("Student register error:", err);
        return res.status(500).send("Failed to register student.");
      }

      //Redirect to login page after successful register
      return res.redirect("/student-login");
    });
  //Catch bcrypt errors
  } catch (e) {
      console.error("Hashing/register error:", e);
      return res.status(500).send("Server error.");
  }
});

//Session middleware to load student from session cookie
function loadStudentFromSession(req, res, next) {
  const sid = req.cookies.student_session_id;
  //Not logged in
  if (!sid) {
    req.student = null;
    return next();
  }
  //Lookup session in DB
  const sql = `SELECT st.id, st.name, st.email
              FROM student_sessions ss
              JOIN students st ON st.id = ss.student_id
              WHERE ss.session_id = ?
              AND ss.expires_at > datetime('now')`;
  //Execute query
  db.get(sql, [sid], (err, row) => {
    if (err) {
      console.error("Student session lookup error:", err);
      req.student = null;
      return next();
    }
    req.student = row || null;
    next();
  });
}

//Middleware to protect student pages
function requireStudent(req, res, next) {
  if (!req.student) {
    return res.redirect("/student-login");
  }
  next();
}

//Use the student session loading middleware for all routes
app.use(loadStudentFromSession);

//--APPLICATION ROUTES--//
//Get request to the home page 
app.get('/', (req, res) => {
    res.render('home-page.ejs')
});

//Get admin login page
app.get('/login', (req, res) => {
    res.render('admin-login.ejs')
});

//Get student login page
app.get('/student-login', (req, res) => {
    res.render('student-login.ejs')
});

//Get registration page
app.get("/student-register", (req, res) => {
  res.render("student-register");
});

//Handles student login route
app.post("/student-login", (req, res) => {
  const { email, password } = req.body;
  //Basic validation empty form submission
  if (!email || !password) {
    return res.status(400).send("Missing email or password.");
  }
  //Get student from database
  const sql = "SELECT * FROM students WHERE email = ?";
  //Process database result
  db.get(sql, [email.trim().toLowerCase()], (err, student) => {
    if (err) {
      console.error("Student login DB error:", err);
      return res.status(500).send("Database error.");
    }

    if (!student) {
      return res.status(401).send("Invalid credentials.");
    }
    //Compare password vs stored hash
    bcrypt.compare(password, student.password_hash, (err, match) => {
      if (err) {
        console.error("bcrypt compare error:", err);
        return res.status(500).send("Server error.");
      }
      //If password does not match
      if (!match) {
        return res.status(401).send("Invalid credentials.");
      }

      //Create student session if password matches
      const sessionId = crypto.randomUUID();

      //Insert session into database
      const insertSessionSql = `INSERT INTO student_sessions (session_id, student_id, expires_at)
                                VALUES (?, ?, datetime('now', '+1 day'))`;
      
      //Execute insert
      db.run(insertSessionSql, [sessionId, student.id], (err) => {
        if (err) {
          console.error("Student session insert error:", err);
          return res.status(500).send("Failed to create session.");
        }

        //Different cookie name from admin to avoid conflicts
        res.cookie("student_session_id", sessionId, {
          httpOnly: true,
          sameSite: "lax",
        });
        //Redirect to protected student events page
        return res.redirect("/student-events");
      });
    });
  });
});

//Handles student logout route
app.post("/student-logout", requireStudent, (req, res) => {
  const sessionId = req.cookies.student_session_id;

  if (!sessionId) {
    return res.redirect("/student-login");
  }

  db.run("DELETE FROM student_sessions WHERE session_id = ?", [sessionId], (err) => {
    if (err) {
      console.error("Student logout error:", err);
      return res.status(500).send("Failed to logout.");
    }

    res.clearCookie("student_session_id");
    return res.redirect("/");
  });
});

//Get to individual page for registration
app.get("/register-for-event/:id", requireStudent, (req, res) => {
  //Extract event ID from the route parameter, convert to integer base 10
  const eventId = parseInt(req.params.id, 10);

  //Validate the ID if not a number return 400 bad request
  if (Number.isNaN(eventId)) {
    return res.status(400).send("Invalid event id.");
  }

  //SQL query to retrieve the specific event (? is a parameter placeholder)
  const sql = "SELECT * FROM events WHERE id = ?";

  //Execute query
  db.get(sql, [eventId], (err, row) => {

    //Handle database error
    if (err) {
      console.error("Database query error:", err);
      return res.status(500).send("Database error.");
    }

    //Handle non-existent event
    if (!row) {
      return res.status(404).send("Event not found.");
    }

    //Render the individual event page
    res.render("individual-event-student-register.ejs", {
      eventRow: row
    });
  });
})

//Handles student's ticket booking
//Student books tickets for an event
//Input: number of tickets (1-4) (logged in student only)
app.post("/book/:eventId", requireStudent, (req, res) => {
  const eventId = parseInt(req.params.eventId, 10);
  const studentId = req.student.id;
  const quantity = parseInt(req.body.bookTickets, 10);

  //Basic validation, event must exist
  if (Number.isNaN(eventId)) {
    return res.status(400).send("Invalid event ID.");
  }
  //Validate quantity (backend side)
  if (Number.isNaN(quantity) || quantity < 1 || quantity > 4) {
    return res.status(400).send("You can book between 1 and 4 tickets.");
  }

  //Check ticket availability
  const availabilitySql = `SELECT
                          e.total_tickets - COALESCE(SUM(b.quantity), 0) AS tickets_left
                          FROM events e
                          LEFT JOIN bookings b ON b.event_id = e.id
                          WHERE e.id = ?
                          GROUP BY e.id`;

  //Execute availability query
  db.get(availabilitySql, [eventId], (err, row) => {
    if (err) {
      console.error(err);
      return res.status(500).send("Database error.");
    }

    if (!row) {
      return res.status(404).send("Event not found.");
    }

    if (row.tickets_left < quantity) {
      return res.status(400).send("Not enough tickets left.");
    }

    //Insert booking
    const insertSql = `INSERT INTO bookings (event_id, student_id, quantity)
                      VALUES (?, ?, ?)`;

    //Execute insert
    db.run(insertSql, [eventId, studentId, quantity], function (err) {
      if (err) {
        // UNIQUE(event_id, student_id) violation
        if (err.code === "SQLITE_CONSTRAINT") {
          return res
            .status(409)
            .send("You have already registered for this event.");
        }

        console.error(err);
        return res.status(500).send("Failed to register for event.");
      }

      //Success booking, redirect to student's events page
      return res.redirect(`/student-events`);
    });
  });
});


//Get request to teacher's events page
app.get('/teacher-events', requireAdmin, (req, res) => {
    //query to get all events along with tickets left
    const sql = `SELECT
                  e.*,
                  e.total_tickets - COALESCE(SUM(b.quantity), 0) AS tickets_left
                  FROM events e
                  LEFT JOIN bookings b ON b.event_id = e.id
                  GROUP BY e.id
                  ORDER BY e.created_at DESC`;
    //execute query
    db.all(sql, [], (err, rows) => {
    if (err) {
      console.error(err);
      return res.status(500).send("Database error");
    }

    // Note: rows is ALWAYS an array
    // [] if no events
    res.render("teacher-events", {
      eventRows: rows
    });
  });
});

//Get request to student's events page
app.get('/student-events', requireStudent, (req, res) => {
    //Query to get all events along with tickets left
    const sql = `SELECT
                  e.*,
                  e.total_tickets - COALESCE(SUM(b.quantity), 0) AS tickets_left
                  FROM events e
                  LEFT JOIN bookings b ON b.event_id = e.id
                  GROUP BY e.id
                  ORDER BY e.created_at DESC`;
    //Execute query
    db.all(sql, [], (err, rows) => {
    if (err) {
      console.error(err);
      return res.status(500).send("Database error");
    }

    // Note: rows is ALWAYS an array
    // [] if no events
    res.render("student-events", {
      eventRows: rows
    });
  });
});

//Get request to student's registered events page
app.get("/student-registered-events", requireStudent, (req, res) => {
  const studentId = req.student.id;

  // Query: get events this student registered for, plus computed tickets_left
  const sql = `SELECT e.*, b.quantity AS my_quantity,
              COALESCE(SUM(b2.quantity), 0) AS tickets_sold,
              e.total_tickets - COALESCE(SUM(b2.quantity), 0) AS tickets_left
              FROM bookings b
              JOIN events e ON e.id = b.event_id
              LEFT JOIN bookings b2 ON b2.event_id = e.id
              WHERE b.student_id = ?
              GROUP BY e.id
              ORDER BY b.created_at DESC`;

  //Execute query, studentId as parameter
  db.all(sql, [studentId], (err, rows) => {
    if (err) {
      console.error(err);
      return res.status(500).send("Database error");
    }
    
    res.render("student-registered-events.ejs", {
      eventRows: rows
    });
  });
});

//Get request to teacher's page
app.get('/create-new-event', requireAdmin, (req, res) => {
    res.render('create-new-event.ejs')
});

//Handles teachers submitting a new event
//Input: title, short description, event date, start time, end time, location, total tickets, ticket price, details
app.post('/submit-new-event', requireAdmin, (req, res) =>{
    //get the user input from the form
    const {title, 
          shortDesc, 
          eventDate, 
          startTime, 
          endTime, 
          location, 
          totalTickets, 
          ticketPrice, 
          details} = req.body;
    //Server side validation beside client side validation
    if (
    !title ||
    !shortDesc ||
    !eventDate ||
    !startTime ||
    !endTime ||
    !location ||
    totalTickets === undefined ||
    ticketPrice === undefined ||
    !details) 
    {
        return res.status(400).send("Missing required fields.");
    }
    //Convert numeric inputs to actual numbers
    const totalTicketsInt = parseInt(totalTickets, 10);
    const ticketPriceFloat = parseFloat(ticketPrice);

    //Validate total number of tickets and ticket price
    if (Number.isNaN(totalTicketsInt) || totalTicketsInt < 1) {
        return res.status(400).send("Total tickets must be a number >= 1.");
    }
    //Cannot be negative price
    if (Number.isNaN(ticketPriceFloat) || ticketPriceFloat < 0) {
        return res.status(400).send("Ticket price must be a number >= 0.");
    }

    //Validate end time is after start time
    if (endTime <= startTime) {
        return res.status(400).send("End time must be after start time.");
    }

    //SQL insert new event (parameterized to avoid SQL injection)
    const sql = `INSERT INTO events
                (title, 
                short_desc, 
                event_date, 
                start_time,
                end_time, 
                location, 
                total_tickets, 
                ticket_price, 
                details)
                VALUES
                (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
    
    
  //Map validated form values variables to SQL parameters
    const params = [
        title.trim(),
        shortDesc.trim(),
        eventDate,
        startTime,
        endTime,
        location,
        totalTicketsInt,
        ticketPriceFloat,
        details.trim(),
    ];

  //Execute database insert operation
  //db.run executes the SQL statement and inserts the new event.
  //this.lastID will contain the ID of the newly created event.
  db.run(sql, params, function (err) {
    if (err) {
      //Log database error 
      console.error("Database insert error:", err);

      //Return a 500 Internal Server Error to the client
      return res.status(500).send("Failed to save event.");
    }
    //After the event is saved, redirect the teacher
    //Back to the events listing page.
    return res.redirect("/teacher-events");
  });
});

// Handles teachers updating an existing event
// Input: title, shortDesc, eventDate, startTime, endTime, location, totalTickets, ticketPrice, details
app.post("/update-event/:id", requireAdmin, (req, res) => {

  //Get event id from URL
  const eventId = parseInt(req.params.id, 10);

  if (Number.isNaN(eventId)) {
    return res.status(400).send("Invalid event ID.");
  }

  //Extract form data
  const {
    title,
    shortDesc,
    eventDate,
    startTime,
    endTime,
    location,
    totalTickets,
    ticketPrice,
    details,
  } = req.body;

  //Server-side validation
  if (
    !title ||
    !shortDesc ||
    !eventDate ||
    !startTime ||
    !endTime ||
    !location ||
    totalTickets === undefined ||
    ticketPrice === undefined ||
    !details
  ) {
    return res.status(400).send("Missing required fields.");
  }

  //Convert numbers
  const totalTicketsInt = parseInt(totalTickets, 10);
  const ticketPriceFloat = parseFloat(ticketPrice);

  if (Number.isNaN(totalTicketsInt) || totalTicketsInt < 1) {
    return res.status(400).send("Total tickets must be a number >= 1.");
  }

  if (Number.isNaN(ticketPriceFloat) || ticketPriceFloat < 0) {
    return res.status(400).send("Ticket price must be a number >= 0.");
  }

  //Validate time
  if (endTime <= startTime) {
    return res.status(400).send("End time must be after start time.");
  }

  //SQL UPDATE
  const sql = `
    UPDATE events
    SET
      title = ?,
      short_desc = ?,
      event_date = ?,
      start_time = ?,
      end_time = ?,
      location = ?,
      total_tickets = ?,
      ticket_price = ?,
      details = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `;

  const params = [
    title.trim(),
    shortDesc.trim(),
    eventDate,
    startTime,
    endTime,
    location,
    totalTicketsInt,
    ticketPriceFloat,
    details.trim(),
    eventId
  ];

  db.run(sql, params, function (err) {
    if (err) {
      console.error("Update error:", err);
      return res.status(500).send("Failed to update event.");
    }

    if (this.changes === 0) {
      return res.status(404).send("Event not found.");
    }

    //Redirect back to teacher event list
    return res.redirect("/teacher-events");
  });
});


//Handles delete event requests
app.post("/delete/:id", requireAdmin, (req, res) => {
  //Read the id from the URL, convert string to integer in base 10
  const eventId = parseInt(req.params.id, 10);

  //Validate the id, if it is not a number return 400 bad request
  if (Number.isNaN(eventId)) {
    return res.status(400).send("Invalid event id.");
  }

  //SQL delete (parameterized to avoid SQL injection)
  const sql = "DELETE FROM events WHERE id = ?";

  //Execute delete
  db.run(sql, [eventId], function (err) {
    if (err) {
      console.error("Database delete error:", err);
      return res.status(500).send("Failed to delete event.");
    }

    //If no rows were deleted, the id did not exist
    if (this.changes === 0) {
      return res.status(404).send("Event not found.");
    }

    //Redirect back to list so organiser sees updated list
    return res.redirect("/teacher-events");
  });
});

//Post request for students to opt out from an event
//Removes the booking for the logged-in student for the specified event
//Also frees up the tickets for other students to book
// Student opts out from an event (cancel their booking)
app.post("/opt-out-from-event/:eventId", requireStudent, (req, res) => {
  const eventId = parseInt(req.params.eventId, 10);
  const studentId = req.student.id;

  //Validate event id
  if (Number.isNaN(eventId)) {
    return res.status(400).send("Invalid event ID.");
  }

  //Delete the booking for this student
  const sql = `DELETE FROM bookings
              WHERE event_id = ?
              AND student_id = ?`;

  db.run(sql, [eventId, studentId], function (err) {
    if (err) {
      console.error("Opt-out error:", err);
      return res.status(500).send("Database error.");
    }

    //If no row was deleted, the student was not registered
    if (this.changes === 0) {
      return res.status(404).send("You are not registered for this event.");
    }

    //Success redirect back to student's registered events
    return res.redirect("/student-registered-events");
  });
});

//Get request to individual event for teachers
//Displays a single event in the teacher view.
app.get("/individual-event-teacher-view/:id", requireAdmin, (req, res) => {

  //Extract event ID from the route parameter, convert to integer base 10
  const eventId = parseInt(req.params.id, 10);

  //Validate the ID if not a number return 400 bad request
  if (Number.isNaN(eventId)) {
    return res.status(400).send("Invalid event id.");
  }

  //SQL query to retrieve the specific event (? is a parameter placeholder)
  const sql = `SELECT
              e.*,
              e.total_tickets - COALESCE(SUM(b.quantity), 0) AS tickets_left
              FROM events e
              LEFT JOIN bookings b ON b.event_id = e.id
              WHERE e.id = ?
              GROUP BY e.id`;
              
  //Execute query
  db.get(sql, [eventId], (err, eventRow) => {

    //Handle database error
    if (err) {
      console.error("Database query error:", err);
      return res.status(500).send("Database error.");
    }

    //Handle non-existent event
    if (!eventRow) {
      return res.status(404).send("Event not found.");
    }

    //Get registered students for this event
    const participantsSql = `SELECT
                            s.id,
                            s.name,
                            s.email,
                            b.quantity,
                            b.created_at
                            FROM bookings b
                            JOIN students s ON s.id = b.student_id
                            WHERE b.event_id = ?
                            ORDER BY b.created_at DESC`;

    db.all(participantsSql, [eventId], (err, participants) => {
      if (err) {
        console.error("Participants query error:", err);
        return res.status(500).send("Database error.");
      }

      //Render the individual event page
      res.render("individual-event-teacher-view.ejs", {
      eventRow, participants
      });
    });
  });
});

//Get request to individual event for students
//Displays a single event in the student view.
app.get("/individual-event-student-view/:id", (req, res) => {

  //Extract event ID from the route parameter, convert to integer base 10
  const eventId = parseInt(req.params.id, 10);

  //Validate the ID if not a number return 400 bad request
  if (Number.isNaN(eventId)) {
    return res.status(400).send("Invalid event id.");
  }

  //SQL query to retrieve the specific event (? is a parameter placeholder)
  //const sql = "SELECT * FROM events WHERE id = ?";

  const sql = `SELECT
              e.*,
              e.total_tickets - COALESCE(SUM(b.quantity), 0) AS tickets_left
              FROM events e
              LEFT JOIN bookings b ON b.event_id = e.id
              WHERE e.id = ?
              GROUP BY e.id`;

  //Execute query
  db.get(sql, [eventId], (err, row) => {

    //Handle database error
    if (err) {
      console.error("Database query error:", err);
      return res.status(500).send("Database error.");
    }

    //Handle non-existent event
    if (!row) {
      return res.status(404).send("Event not found.");
    }

    //Render the individual event page
    res.render("individual-event-student-view.ejs", {
      eventRow: row
    });
  });
});

//Get request to display edit event page
//Displays a single event in the teacher view.
app.get("/edit-event/:id", requireAdmin, (req, res) => {

  //Extract event ID from the route parameter, convert to integer base 10
  const eventId = parseInt(req.params.id, 10);

  //Validate the ID if not a number return 400 bad request
  if (Number.isNaN(eventId)) {
    return res.status(400).send("Invalid event id.");
  }

  //SQL query to retrieve the specific event (? is a parameter placeholder)
  const sql = "SELECT * FROM events WHERE id = ?";

  //Execute query
  db.get(sql, [eventId], (err, row) => {

    //Handle database error
    if (err) {
      console.error("Database query error:", err);
      return res.status(500).send("Database error.");
    }

    //Handle non-existent event
    if (!row) {
      return res.status(404).send("Event not found.");
    }

    //Render the individual event page
    res.render("edit-event.ejs", {
      eventRow: row
    });
  });
});

//--START THE SERVER--//
//Make the web application listen for HTTP requests
app.listen(port, () => {
    console.log(`Example app listening on port ${port}`)
})

