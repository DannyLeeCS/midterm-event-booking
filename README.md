##  Event Booking Website ##
### CM2040 Database Networks and the Web Coursework ###

### Screenshots
<img width="1596" height="575" alt="image" src="https://github.com/user-attachments/assets/92a841e9-3add-4432-b82e-d17f7fdc1b92" />
<img width="1600" height="499" alt="image" src="https://github.com/user-attachments/assets/5a959509-46bf-4945-8440-c2afbf848f02" />
<img width="1303" height="701" alt="image" src="https://github.com/user-attachments/assets/8e851d30-2436-48e3-a5d4-fbe7e7517a7c" />
<img width="1574" height="581" alt="image" src="https://github.com/user-attachments/assets/99f975d4-e1be-4ab7-b929-1eee6c9d8e4c" />
<img width="1579" height="573" alt="image" src="https://github.com/user-attachments/assets/0efc593e-2657-4ddd-9bae-3da73a3a46e5" />
<img width="1299" height="733" alt="image" src="https://github.com/user-attachments/assets/3486bb97-6d86-46e5-87b6-53ec6cc22793" />
<img width="1301" height="706" alt="image" src="https://github.com/user-attachments/assets/8eaab1c8-e801-4713-8d0a-75e5d87e5f44" />
<img width="1579" height="566" alt="image" src="https://github.com/user-attachments/assets/a115f795-1562-44f4-80e8-b5a96e73913b" />

### Demo video
https://drive.google.com/file/d/1pThn8QZMVwZgm7PLW1Vex6gHnGd1m8Cb/view?usp=sharing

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
