@import url("https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Inter:wght@400;500;600&display=swap");

@tailwind base;
@tailwind components;
@tailwind utilities;

html,
body {
  background: #fafaf8;
  color: #16151a;
}

.display-font {
  font-family: "Fraunces", ui-serif, Georgia, serif;
}

.ledger-row {
  border-bottom: 1px solid #e5e3dd;
}

::selection {
  background: #b8905a33;
}
