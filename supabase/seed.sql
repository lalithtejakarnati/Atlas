-- Seed data for Atlas Engineering Learning Platform
-- Minimal seed data for test execution

-- Insert domains (idempotent)
insert into domains (slug, name, description, icon) values
  ('frontend', 'Frontend Engineering', 'HTML, CSS, JavaScript, React, TypeScript, Next.js', 'code'),
  ('backend', 'Backend Engineering', 'Python, Node.js, APIs, FastAPI', 'terminal'),
  ('database', 'Database Engineering', 'SQL, PostgreSQL, MySQL, MongoDB', 'database')
on conflict (slug) do nothing;

-- Insert technologies
insert into technologies (domain_id, slug, name, description, icon) values
  ((select id from domains where slug = 'frontend'), 'html', 'HTML', 'HyperText Markup Language', 'code'),
  ((select id from domains where slug = 'frontend'), 'css', 'CSS', 'Cascading Style Sheets', 'css'),
  ((select id from domains where slug = 'frontend'), 'javascript', 'JavaScript', 'Programming language', 'javascript'),
  ((select id from domains where slug = 'backend'), 'python', 'Python', 'Programming language', 'python'),
  ((select id from domains where slug = 'backend'), 'nodejs', 'Node.js', 'JavaScript runtime', 'nodejs'),
  ((select id from domains where slug = 'database'), 'sql', 'SQL', 'Structured Query Language', 'sql'),
  ((select id from domains where slug = 'database'), 'postgresql', 'PostgreSQL', 'Relational database', 'database');

-- Frontend Development Learning Path
insert into learning_paths (domain_id, slug, name, description, published) values
  ((select id from domains where slug = 'frontend'), 'frontend-basics', 'Frontend Development', 'Learn modern frontend development from HTML to React', true);

-- Backend Development Learning Path
insert into learning_paths (domain_id, slug, name, description, published) values
  ((select id from domains where slug = 'backend'), 'backend-basics', 'Backend Development', 'Learn backend development with Python and Node.js', true);

-- Database Engineering Learning Path
insert into learning_paths (domain_id, slug, name, description, published) values
  ((select id from domains where slug = 'database'), 'database-basics', 'Database Engineering', 'Learn database design and SQL fundamentals', true);

-- Link technologies to learning paths
update technologies set learning_path_id = (select id from learning_paths where slug = 'frontend-basics')
where slug in ('html', 'css', 'javascript');

update technologies set learning_path_id = (select id from learning_paths where slug = 'backend-basics')
where slug in ('python', 'nodejs');

update technologies set learning_path_id = (select id from learning_paths where slug = 'database-basics')
where slug in ('sql', 'postgresql');

-- Frontend Courses
insert into courses (path_id, slug, name, description, published) values
  ((select id from learning_paths where slug = 'frontend-basics'), 'html-fundamentals', 'HTML Fundamentals', 'Learn HTML document structure, semantic elements, and accessibility', true),
  ((select id from learning_paths where slug = 'frontend-basics'), 'css-layout', 'CSS Layout', 'Master CSS Flexbox, Grid, and responsive design', true),
  ((select id from learning_paths where slug = 'frontend-basics'), 'javascript-fundamentals', 'JavaScript Fundamentals', 'Learn JavaScript syntax, variables, control flow, and functions', true);

-- Backend Courses
insert into courses (path_id, slug, name, description, published) values
  ((select id from learning_paths where slug = 'backend-basics'), 'python-basics', 'Python Fundamentals', 'Learn Python syntax, data structures, and modules', true),
  ((select id from learning_paths where slug = 'backend-basics'), 'fastapi-intro', 'FastAPI Introduction', 'Build REST APIs with FastAPI', true);

-- Database Courses
insert into courses (path_id, slug, name, description, published) values
  ((select id from learning_paths where slug = 'database-basics'), 'sql-foundations', 'SQL Foundations', 'Learn SQL queries, joins, and aggregations', true),
  ((select id from learning_paths where slug = 'database-basics'), 'database-design', 'Database Design', 'Design normalized databases and understand constraints', true);

-- HTML Fundamentals Modules
insert into modules (course_id, title, description, position, published) values
  ((select id from courses where slug = 'html-fundamentals'), 'Getting Started', 'Introduction to HTML and document structure', 1, true),
  ((select id from courses where slug = 'html-fundamentals'), 'Semantic HTML', 'Semantic elements and accessibility', 2, true);

-- CSS Layout Modules
insert into modules (course_id, title, description, position, published) values
  ((select id from courses where slug = 'css-layout'), 'CSS Basics', 'Selectors, colors, and typography', 1, true),
  ((select id from courses where slug = 'css-layout'), 'Flexbox', 'Flexible box model layout', 2, true);

-- JavaScript Fundamentals Modules
insert into modules (course_id, title, description, position, published) values
  ((select id from courses where slug = 'javascript-fundamentals'), 'Variables and Data Types', 'JavaScript variables, data types, and type coercion', 1, true),
  ((select id from courses where slug = 'javascript-fundamentals'), 'Control Flow', 'Conditionals, loops, and control structures', 2, true);

-- Python Basics Modules
insert into modules (course_id, title, description, position, published) values
  ((select id from courses where slug = 'python-basics'), 'Syntax and Variables', 'Python syntax, variables, and data types', 1, true),
  ((select id from courses where slug = 'python-basics'), 'Functions', 'Functions and modules', 2, true);

-- SQL Foundations Modules
insert into modules (course_id, title, description, position, published) values
  ((select id from courses where slug = 'sql-foundations'), 'Basic Queries', 'SELECT, WHERE, ORDER BY', 1, true),
  ((select id from courses where slug = 'sql-foundations'), 'Joins', 'INNER, LEFT, RIGHT joins', 2, true);

-- HTML Lessons (Module 1: Getting Started)
insert into lessons (module_id, title, description, position, slug, published) values
  ((select id from modules where title = 'Getting Started' and course_id = (select id from courses where slug = 'html-fundamentals')), 'What is HTML?', 'Introduction to HTML and its purpose', 1, 'what-is-html', true),
  ((select id from modules where title = 'Getting Started' and course_id = (select id from courses where slug = 'html-fundamentals')), 'Document Structure', 'HTML document structure with doctype, html, head, and body', 2, 'document-structure', true);

-- HTML Lessons (Module 2: Semantic HTML)
insert into lessons (module_id, title, description, position, slug, published) values
  ((select id from modules where title = 'Semantic HTML' and course_id = (select id from courses where slug = 'html-fundamentals')), 'Semantic Elements', 'header, nav, main, section, article, footer', 1, 'semantic-elements', true);

-- CSS Lessons (Module: CSS Basics)
insert into lessons (module_id, title, description, position, slug, published) values
  ((select id from modules where title = 'CSS Basics' and course_id = (select id from courses where slug = 'css-layout')), 'Selectors', 'CSS selectors and specificity', 1, 'selectors', true);

-- CSS Lessons (Module: Flexbox)
insert into lessons (module_id, title, description, position, slug, published) values
  ((select id from modules where title = 'Flexbox' and course_id = (select id from courses where slug = 'css-layout')), 'Flex Container', 'Flexible box model layout', 1, 'flex-container', true);

-- JavaScript Fundamentals Lessons (with fixed UUIDs for prerequisite tests)
-- Prerequisite lesson: Variables and Data Types (UUID: c44d524e-09fc-4be9-953a-eb16990cce58)
insert into lessons (id, module_id, title, description, position, slug, published) values
  ('c44d524e-09fc-4be9-953a-eb16990cce58',
   (select id from modules where title = 'Variables and Data Types' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Variables and Data Types', 'JavaScript variables, data types, and type coercion', 1, 'variables-and-data-types', true);

-- Locked lesson: Control Flow (UUID: 290dff88-c78d-44c6-9138-bed0a88a90f4)
insert into lessons (id, module_id, title, description, position, slug, published) values
  ('290dff88-c78d-44c6-9138-bed0a88a90f4',
   (select id from modules where title = 'Control Flow' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Control Flow', 'Conditionals, loops, and control structures', 1, 'control-flow', true);

-- Prerequisite relationship: Control Flow requires Variables and Data Types
insert into lesson_prerequisites (lesson_id, prerequisite_lesson_id) values
  ('290dff88-c78d-44c6-9138-bed0a88a90f4', 'c44d524e-09fc-4be9-953a-eb16990cce58')
on conflict do nothing;

-- Python Lessons
insert into lessons (module_id, title, description, position, slug, published) values
  ((select id from modules where title = 'Syntax and Variables' and course_id = (select id from courses where slug = 'python-basics')), 'Variables', 'Python variables and data types', 1, 'variables', true),
  ((select id from modules where title = 'Functions' and course_id = (select id from courses where slug = 'python-basics')), 'Functions', 'Defining and calling functions', 1, 'functions', true);

-- SQL Lessons
insert into lessons (module_id, title, description, position, slug, published) values
  ((select id from modules where title = 'Basic Queries' and course_id = (select id from courses where slug = 'sql-foundations')), 'SELECT Statement', 'Basic SELECT queries', 1, 'select-statement', true),
  ((select id from modules where title = 'Joins' and course_id = (select id from courses where slug = 'sql-foundations')), 'Inner Join', 'INNER JOIN syntax', 1, 'inner-join', true);

-- Challenge example for Frontend HTML fundamentals
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution) values
  ('coding', 'beginner', 'frontend', 'Create HTML Page', 'Create a valid HTML page with a title and one paragraph', '<!DOCTYPE html>
<html lang="en">
<head>
  <title>My Page</title>
</head>
<body>

</body>
</html>', '<!DOCTYPE html>
<html lang="en">
<head>
  <title>My Page</title>
</head>
<body>
  <p>Hello, World!</p>
</body>
</html>');

-- Challenge tests for the HTML challenge
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'Create HTML Page' and domain_slug = 'frontend'), 'Valid HTML structure', '{}', '"valid"');

-- Content blocks for HTML Fundamentals lessons
-- Lesson 1: What is HTML?
insert into content_blocks (lesson_id, type, title, content, position, published) values
  ((select id from lessons where slug = 'what-is-html'), 'text', 'Introduction to HTML', '<p>HTML (HyperText Markup Language) is the standard markup language for creating web pages. It describes the structure of a web page using a series of elements.</p><p>HTML elements are represented by tags, such as <code><h1></code>, <code><p></code>, <code><div></code>, etc. Browsers do not display the HTML tags, but use them to render the content of the page.</p>', 1, true),
  ((select id from lessons where slug = 'what-is-html'), 'code-example', 'Basic HTML Structure', '<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>My First Page</title>
</head>
<body>
  <h1>Hello, World!</h1>
  <p>This is my first HTML page.</p>
</body>
</html>', 2, true);

-- Lesson 2: Document Structure
insert into content_blocks (lesson_id, type, title, content, position, published) values
  ((select id from lessons where slug = 'document-structure'), 'text', 'HTML Document Structure', '<p>An HTML document has a specific structure that must be followed for browsers to correctly render the page.</p><h3>The Required Parts:</h3><ul><li><strong><!DOCTYPE html></strong> - Declares the document type as HTML5</li><li><strong><html></strong> - The root element of the page</li><li><strong><head></strong> - Contains meta-information about the document</li><li><strong><body></strong> - Contains the visible page content</li></ul>', 1, true),
  ((select id from lessons where slug = 'document-structure'), 'diagram', 'Document Tree', 'html\n├── head\n│   ├── meta charset\n│   ├── meta viewport\n│   └── title\n└── body\n    ├── h1\n    ├── p\n    └── div\n        ├── header\n        ├── main\n        └── footer', 2, true);

-- Lesson 3: Semantic Elements
insert into content_blocks (lesson_id, type, title, content, position, published) values
  ((select id from lessons where slug = 'semantic-elements'), 'text', 'Semantic HTML Elements', '<p>Semantic elements clearly describe their meaning to both the browser and the developer.</p><h3>Common Semantic Elements:</h3><ul><li><strong><header></strong> - Header for a document or section</li><li><strong><nav></strong> - Navigation links</li><li><strong><main></strong> - Main content of the document</li><li><strong><section></strong> - A section in a document</li><li><strong><article></strong> - Independent, self-contained content</li><li><strong><aside></strong> - Content aside from the main content</li><li><strong><footer></strong> - Footer for a document or section</li></ul>', 1, true),
  ((select id from lessons where slug = 'semantic-elements'), 'code-example', 'Semantic Page Structure', '<body>\n  <header>\n    <h1>Site Title</h1>\n    <nav>\n      <ul>\n        <li><a href="/">Home</a></li>\n        <li><a href="/about">About</a></li>\n      </ul>\n    </nav>\n  </header>\n  <main>\n    <article>\n      <h2>Article Title</h2>\n      <p>Article content...</p>\n    </article>\n  </main>\n  <footer>\n    <p>&copy; 2024 My Site</p>\n  </footer>\n</body>', 2, true);

-- Lesson 4: CSS Selectors
insert into content_blocks (lesson_id, type, title, content, position, published) values
  ((select id from lessons where slug = 'selectors'), 'text', 'CSS Selectors and Specificity', '<p>CSS selectors are patterns used to select the elements you want to style.</p><h3>Basic Selectors:</h3><ul><li><strong>Element selector</strong> - <code>p</code> selects all <p> elements</li><li><strong>Class selector</strong> - <code>.intro</code> selects all elements with class="intro"</li><li><strong>ID selector</strong> - <code>#header</code> selects the element with id="header"</li><li><strong>Universal selector</strong> - <code>*</code> selects all elements</li></ul><h3>Specificity:</h3><p>When multiple selectors target the same element, the one with higher specificity wins. Specificity is calculated as: Inline styles > IDs > Classes/Attributes > Elements.</p>', 1, true);

-- Lesson 5: Flex Container
insert into content_blocks (lesson_id, type, title, content, position, published) values
  ((select id from lessons where slug = 'flex-container'), 'text', 'Flexible Box Layout', '<p>Flexbox is a one-dimensional layout method for arranging items in rows or columns.</p><h3>Container Properties:</h3><ul><li><strong>display: flex</strong> - Defines a flex container</li><li><strong>flex-direction</strong> - row, row-reverse, column, column-reverse</li><li><strong>justify-content</strong> - Alignment on main axis</li><li><strong>align-items</strong> - Alignment on cross axis</li><li><strong>flex-wrap</strong> - Whether items should wrap</li></ul>', 1, true),
  ((select id from lessons where slug = 'flex-container'), 'code-example', 'Flex Container Example', '.container {\n  display: flex;\n  flex-direction: row;\n  justify-content: space-between;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 1rem;\n}', 2, true);

-- Lesson 6: JavaScript Variables and Data Types
insert into content_blocks (lesson_id, type, title, content, position, published) values
  ((select id from lessons where slug = 'variables-and-data-types'), 'text', 'JavaScript Variables and Data Types', '<p>In JavaScript, variables are containers for storing data values. JavaScript uses dynamic typing, meaning variables can hold values of any type and can change types during execution.</p><h3>Variable Declarations:</h3><ul><li><strong>let</strong> - Block-scoped, mutable binding</li><li><strong>const</strong> - Block-scoped, immutable binding (reference)</li><li><strong>var</strong> - Function-scoped, hoisted (legacy)</li></ul><h3>Primitive Data Types:</h3><ul><li><strong>string</strong> - Text data: <code>"Hello"</code> or <code>''Hello''</code></li><li><strong>number</strong> - Integers and floats: <code>42</code>, <code>3.14</code></li><li><strong>boolean</strong> - True/False: <code>true</code>, <code>false</code></li><li><strong>null</strong> - Intentional absence of value</li><li><strong>undefined</strong> - Uninitialized variable</li><li><strong>bigint</strong> - Large integers: <code>9007199254740991n</code></li><li><strong>symbol</strong> - Unique identifiers</li></ul><h3>Type Coercion:</h3><p>JavaScript automatically converts types in certain contexts. Understanding this helps avoid bugs:</p><pre><code>// String concatenation\n"5" + 2 // "52" (number converted to string)\n// Numeric operations\n"5" - 2 // 3 (string converted to number)\n// Boolean context\nif ("hello") { /* truthy */ }\nif (0) { /* falsy */ }</code></pre>', 1, true),
  ((select id from lessons where slug = 'variables-and-data-types'), 'code-example', 'Variable Examples', '// Variable declarations\nlet name = "Alice";\nconst age = 25;\nvar isStudent = true;\n\n// Data types\nlet price = 19.99;\nlet quantity = 3;\nlet total = price * quantity;\n\n// Type checking\nconsole.log(typeof name);  // "string"\nconsole.log(typeof age);   // "number"\nconsole.log(typeof isStudent); // "boolean"\n\n// Type coercion examples\nconsole.log("5" + 2);      // "52"\nconsole.log("5" - 2);      // 3\nconsole.log(Number("42")); // 42', 2, true);

-- Lesson 7: JavaScript Control Flow
insert into content_blocks (lesson_id, type, title, content, position, published) values
  ((select id from lessons where slug = 'control-flow'), 'text', 'Conditional Execution with If-Else and Switch', '<p>Control flow statements let you execute different code based on conditions. JavaScript provides <code>if</code>, <code>else if</code>, <code>else</code>, and <code>switch</code> statements.</p><h3>If-Else Statements:</h3><pre><code>if (condition) {\n  // code when true\n} else if (otherCondition) {\n  // code when other condition true\n} else {\n  // code when all false\n}</code></pre><h3>Switch Statements:</h3><pre><code>switch (expression) {\n  case value1:\n    // code\n    break;\n  case value2:\n    // code\n    break;\n  default:\n    // default code\n}</code></pre><h3>Guard Clauses:</h3><p>Return early to reduce nesting:</p><pre><code>function processUser(user) {\n  if (!user) return null;\n  if (!user.isActive) return null;\n  // process active user\n  return user;\n}</code></pre>', 1, true),
  ((select id from lessons where slug = 'control-flow'), 'code-example', 'Control Flow Examples', '// If-else example\nlet score = 85;\nlet grade;\n\nif (score >= 90) {\n  grade = "A";\n} else if (score >= 80) {\n  grade = "B";\n} else if (score >= 70) {\n  grade = "C";\n} else {\n  grade = "F";\n}\n\nconsole.log(grade); // "B"\n\n// Switch example\nlet day = "Monday";\nlet activity;\n\nswitch (day) {\n  case "Monday":\n  case "Wednesday":\n  case "Friday":\n    activity = "Gym";\n    break;\n  case "Tuesday":\n  case "Thursday":\n    activity = "Study";\n    break;\n  default:\n    activity = "Rest";\n}\n\nconsole.log(activity); // "Gym"\n\n// Guard clause example\nfunction calculateDiscount(price, isMember) {\n  if (!isMember) return price;\n  if (price < 10) return price;\n  return price * 0.9;\n>', 2, true),
  ((select id from lessons where slug = 'control-flow'), 'text', 'Practice: Refactor Nested Discounts', '<p>Refactor the following nested conditional into guard clauses:</p><pre><code>function getShippingCost(order) {\n  if (order) {\n    if (order.items) {\n      if (order.items.length > 0) {\n        if (order.total > 100) {\n          return 0;\n        } else {\n          return 10;\n        }\n      } else {\n        return 0;\n      }\n    } else {\n      return 0;\n    }\n  } else {\n    return 0;\n  }\n}</code></pre><p>Expected refactored version using guard clauses:</p><pre><code>function getShippingCost(order) {\n  if (!order) return 0;\n  if (!order.items) return 0;\n  if (order.items.length === 0) return 0;\n  if (order.total > 100) return 0;\n  return 10;\n}</code></pre>', 3, true);

-- Lesson 6: Python Variables
insert into content_blocks (lesson_id, type, title, content, position, published) values
  ((select id from lessons where slug = 'variables'), 'text', 'Python Variables and Data Types', '<p>Variables are containers for storing data values. Python has no command for declaring a variable - it is created the moment you first assign a value to it.</p><h3>Common Data Types:</h3><ul><li><strong>str</strong> - Text data: <code>"Hello"</code></li><li><strong>int</strong> - Integers: <code>42</code></li><li><strong>float</strong> - Decimals: <code>3.14</code></li><li><strong>bool</strong> - True/False: <code>True</code></li><li><strong>list</strong> - Ordered collection: <code>[1, 2, 3]</code></li><li><strong>dict</strong> - Key-value pairs: <code>{"name": "Alice"}</code></li></ul>', 1, true);

-- Lesson 7: Python Functions
insert into content_blocks (lesson_id, type, title, content, position, published, metadata) values
  ((select id from lessons where slug = 'functions'), 'text', 'Defining and Calling Functions', '<p>A function is a block of code that performs a specific task. Functions help avoid repetition and make code reusable.</p><h3>Function Syntax:</h3><pre><code>def function_name(parameters):\n    # code block\n    return result</code></pre>', 1, true, null),
  ((select id from lessons where slug = 'functions'), 'code-example', 'Function Examples', '# Simple function\ndef greet(name):\n    return f"Hello, {name}!"\n\n# Function with default parameter\ndef greet(name, greeting="Hello"):\n    return f"{greeting}, {name}!"\n\n# Calling functions\nprint(greet("Alice"))\nprint(greet("Bob", "Hi"))', 2, true, null),
  ((select id from lessons where slug = 'functions'), 'interactive-exercise', 'Python Hello World', 'Write a function that returns "Hello, World!" and call it', 3, true,
    jsonb_build_object('challenge_id', (select id from challenges where title = 'Python Hello World' and domain_slug = 'backend')));

-- Lesson 8: SQL SELECT Statement
insert into content_blocks (lesson_id, type, title, content, position, published, metadata) values
  ((select id from lessons where slug = 'select-statement'), 'text', 'Basic SELECT Queries', '<p>The SELECT statement is used to select data from a database.</p><h3>Syntax:</h3><pre><code>SELECT column1, column2, ...\nFROM table_name;\n\n-- Select all columns\nSELECT * FROM table_name;</code></pre><h3>Common Clauses:</h3><ul><li><strong>WHERE</strong> - Filter records</li><li><strong>ORDER BY</strong> - Sort results</li><li><strong>LIMIT</strong> - Limit number of rows returned</li></ul>', 1, true, null),
  ((select id from lessons where slug = 'select-statement'), 'code-example', 'SELECT Examples', '-- Select specific columns\nSELECT first_name, last_name FROM users;\n\n-- Select all columns\nSELECT * FROM users;\n\n-- With WHERE clause\nSELECT * FROM users WHERE age > 18;\n\n-- With ORDER BY\nSELECT * FROM users ORDER BY last_name ASC;\n\n-- With LIMIT\nSELECT * FROM users LIMIT 10;', 2, true, null),
  ((select id from lessons where slug = 'select-statement'), 'interactive-exercise', 'Basic SELECT Query', 'Write a SELECT query to get all users', 3, true,
    jsonb_build_object('challenge_id', (select id from challenges where title = 'Basic SELECT Query' and domain_slug = 'database')));

-- Lesson 9: SQL Inner Join
insert into content_blocks (lesson_id, type, title, content, position, published, metadata) values
  ((select id from lessons where slug = 'inner-join'), 'text', 'INNER JOIN Syntax', '<p>An INNER JOIN returns records that have matching values in both tables.</p><h3>Syntax:</h3><pre><code>SELECT column_name(s)\nFROM table1\nINNER JOIN table2\nON table1.column_name = table2.column_name;</code></pre>', 1, true, null),
  ((select id from lessons where slug = 'inner-join'), 'code-example', 'INNER JOIN Example', '-- Users and their orders\nSELECT users.name, orders.order_date, orders.total\nFROM users\nINNER JOIN orders ON users.id = orders.user_id;\n\n-- Multiple joins\nSELECT users.name, orders.order_date, products.name as product_name\nFROM users\nINNER JOIN orders ON users.id = orders.user_id\nINNER JOIN order_items ON orders.id = order_items.order_id\nINNER JOIN products ON order_items.product_id = products.id;', 2, true, null),
  ((select id from lessons where slug = 'inner-join'), 'interactive-exercise', 'INNER JOIN Query', 'Join users with their orders', 3, true,
    jsonb_build_object('challenge_id', (select id from challenges where title = 'INNER JOIN Query' and domain_slug = 'database')));

-- Python Hello World challenge for functions lesson
insert into challenges (id, type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id) values
  ('be4ea649-efad-4dbe-a6a3-7bac6fd3c059', 'coding', 'beginner', 'backend', 'Python Hello World', 'Write a function that returns "Hello, World!" and call it',
   $$# Write your solution here
def hello_world():
    # TODO: Return "Hello, World!"
    pass

# Call the function and print the result
print(hello_world())$$,
   $$def hello_world():
    return "Hello, World!"

print(hello_world())$$,
   (select id from lessons where slug = 'functions'));

-- Python Variables challenge
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id) values
  ('coding', 'beginner', 'backend', 'Python Variables', 'Create variables of different types and print them',
   $$# Create variables of different types
# TODO: Create a string, integer, float, boolean, and list
name =
age =
height =
is_student =
fruits =

# Print all variables
print(name, age, height, is_student, fruits)$$,
   $$name = "Alice"
age = 25
height = 5.5
is_student = True
fruits = ["apple", "banana", "orange"]

print(name, age, height, is_student, fruits)$$,
   (select id from lessons where slug = 'variables'));

-- SQL SELECT Statement challenge
insert into challenges (id, type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id) values
  ('31668f01-0d39-4773-903a-2825d17f9542', 'coding', 'beginner', 'database', 'Basic SELECT Query', 'Write a SELECT query to get all users',
   '-- Write your SQL query here
-- Select all columns from the users table
',
   'SELECT * FROM users;',
   (select id from lessons where slug = 'select-statement'));

-- SQL Inner Join challenge
insert into challenges (id, type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id) values
  ('d3ff6f58-c743-40b3-a92b-201fc6cb1fab', 'coding', 'beginner', 'database', 'INNER JOIN Query', 'Join users with their orders',
   '-- Write your SQL query here
-- Select user name and order date from users and orders tables
',
   'SELECT users.first_name, users.last_name, orders.order_date
FROM users
INNER JOIN orders ON users.id = orders.user_id;',
   (select id from lessons where slug = 'inner-join'));

-- Fix interactive-exercise content block metadata with correct challenge_ids
-- Python Hello World interactive-exercise
update content_blocks set metadata = jsonb_build_object('challenge_id', 'be4ea649-efad-4dbe-a6a3-7bac6fd3c059')
where type = 'interactive-exercise' and title = 'Python Hello World';

-- Basic SELECT Query interactive-exercise
update content_blocks set metadata = jsonb_build_object('challenge_id', '31668f01-0d39-4773-903a-2825d17f9542')
where type = 'interactive-exercise' and title = 'Basic SELECT Query';

-- INNER JOIN Query interactive-exercise
update content_blocks set metadata = jsonb_build_object('challenge_id', 'd3ff6f58-c743-40b3-a92b-201fc6cb1fab')
where type = 'interactive-exercise' and title = 'INNER JOIN Query';

-- Python Hello World tests
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'Python Hello World' and domain_slug = 'backend'),
   'Output matches Hello World',
   '{}'::jsonb,
   '{"stdout": "Hello, World!\n"}'::jsonb);

-- Python Variables tests
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'Python Variables' and domain_slug = 'backend'),
   'All variables printed',
   '{}'::jsonb,
   '{"stdout": "Alice 25 5.5 True [\"apple\", \"banana\", \"orange\"]\n"}'::jsonb);

-- SQL SELECT tests - expect rows from users table
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'Basic SELECT Query' and domain_slug = 'database'),
   'Returns all users',
   '{}'::jsonb,
   '[{"id":1,"first_name":"Alice","last_name":"Smith","email":"alice@example.com","age":25},{"id":2,"first_name":"Bob","last_name":"Johnson","email":"bob@example.com","age":30},{"id":3,"first_name":"Charlie","last_name":"Williams","email":"charlie@example.com","age":35}]'::jsonb);

-- SQL INNER JOIN tests
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'INNER JOIN Query' and domain_slug = 'database'),
   'Returns user names and order dates',
   '{}'::jsonb,
   '[{"first_name":"Alice","last_name":"Smith","order_date":"2024-01-15"},{"first_name":"Bob","last_name":"Johnson","order_date":"2024-01-16"}]'::jsonb);