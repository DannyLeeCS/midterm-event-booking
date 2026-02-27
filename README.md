##  Coursework Template ##
### CM2040 Database Networks and the Web ###

#### Starting the Application ####
This template sets you off in the right direction for your coursework. To get started:

* Run ```npm install``` from the project directory to install all the node packages.
* Run ```npm run build-db``` to create the database on Mac or Linux 
* Run ```npm run start``` or ```nodemon index.js``` to start serving the web app (Access via http://localhost:3000)


You can also run: 
```npm run clean-db``` to delete the database on Mac or Linux before rebuilding it for a fresh start
```npm run clean-db-win``` to delete the database on Windows before rebuilding it for a fresh start


#### Packages Used in The Application ####
* express: web framework to create routes, handle HTTP requests, and render pages
* ejs: template engine to generate dynamic HTML pages
* sqlite3: database used to store events, users, bookings, and sessions
* bcrypt: securely hash and verify passwords for admin teacher and student logins
* cookie-parser: read session cookies from the browser
* crypto: generate secure random session IDs

#### Admin Credentials Are Created With Database (assumming only one admin teacher is responsible for maintaining events)
Admin credentials are:
* username: admin
* password: admin123
