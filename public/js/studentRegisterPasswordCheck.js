  //JS code to check if passwords match on student registration form
  const form = document.querySelector("form");
  const pw = document.getElementById("password");
  const cpw = document.getElementById("confirmPassword");

  //On form submission, check if passwords match
  form.addEventListener("submit", (e) => {
    if (pw.value !== cpw.value) {
      e.preventDefault();
      alert("Passwords do not match.");
    }
  });
