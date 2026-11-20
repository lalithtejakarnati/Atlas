-- Seed data for Atlas Engineering Learning Platform
-- Minimal seed data for test execution

-- Insert domains
insert into domains (slug, name, description, icon) values
  ('frontend', 'Frontend Engineering', 'HTML, CSS, JavaScript, React, TypeScript, Next.js', 'code'),
  ('backend', 'Backend Engineering', 'Python, Node.js, APIs, FastAPI', 'terminal'),
  ('database', 'Database Engineering', 'SQL, PostgreSQL, MySQL, MongoDB', 'database');

-- Insert technologies
insert into technologies (domain_id, slug, name, description, icon) values
  ((select id from domains where slug = 'frontend'), 'html', 'HTML', 'HyperText Markup Language', 'code'),
  ((select id from domains where slug = 'frontend'), 'css', 'CSS', 'Cascading Style Sheets', 'css'),
  ((select id from domains where slug = 'backend'), 'python', 'Python', 'Programming language', 'python'),
  ((select id from domains where slug = 'backend'), 'nodejs', 'Node.js', 'JavaScript runtime', 'nodejs'),
  ((select id from domains where slug = 'database'), 'sql', 'SQL', 'Structured Query Language', 'sql'),
  ((select id from domains where slug = 'database'), 'postgresql', 'PostgreSQL', 'Relational database', 'database');

-- Frontend Development Learning Path
insert into learning_paths (domain_id, slug, name, description) values
  ((select id from domains where slug = 'frontend'), 'frontend-basics', 'Frontend Development', 'Learn modern frontend development from HTML to React');

-- Backend Development Learning Path
insert into learning_paths (domain_id, slug, name, description) values
  ((select id from domains where slug = 'backend'), 'backend-basics', 'Backend Development', 'Learn backend development with Python and Node.js');

-- Database Engineering Learning Path
insert into learning_paths (domain_id, slug, name, description) values
  ((select id from domains where slug = 'database'), 'database-basics', 'Database Engineering', 'Learn database design and SQL fundamentals');

-- Link technologies to learning paths
update technologies set learning_path_id = (select id from learning_paths where slug = 'frontend-basics')
where slug in ('html', 'css');

update technologies set learning_path_id = (select id from learning_paths where slug = 'backend-basics')
where slug in ('python', 'nodejs');

update technologies set learning_path_id = (select id from learning_paths where slug = 'database-basics')
where slug in ('sql', 'postgresql');

-- Frontend Courses
insert into courses (path_id, slug, name, description) values
  ((select id from learning_paths where slug = 'frontend-basics'), 'html-fundamentals', 'HTML Fundamentals', 'Learn HTML document structure, semantic elements, and accessibility'),
  ((select id from learning_paths where slug = 'frontend-basics'), 'css-layout', 'CSS Layout', 'Master CSS Flexbox, Grid, and responsive design');

-- Backend Courses
insert into courses (path_id, slug, name, description) values
  ((select id from learning_paths where slug = 'backend-basics'), 'python-basics', 'Python Fundamentals', 'Learn Python syntax, data structures, and modules'),
  ((select id from learning_paths where slug = 'backend-basics'), 'fastapi-intro', 'FastAPI Introduction', 'Build REST APIs with FastAPI');

-- Database Courses
insert into courses (path_id, slug, name, description) values
  ((select id from learning_paths where slug = 'database-basics'), 'sql-foundations', 'SQL Foundations', 'Learn SQL queries, joins, and aggregations'),
  ((select id from learning_paths where slug = 'database-basics'), 'database-design', 'Database Design', 'Design normalized databases and understand constraints');

-- HTML Fundamentals Modules
insert into modules (course_id, title, description, position) values
  ((select id from courses where slug = 'html-fundamentals'), 'Getting Started', 'Introduction to HTML and document structure', 1),
  ((select id from courses where slug = 'html-fundamentals'), 'Semantic HTML', 'Semantic elements and accessibility', 2);

-- CSS Layout Modules
insert into modules (course_id, title, description, position) values
  ((select id from courses where slug = 'css-layout'), 'CSS Basics', 'Selectors, colors, and typography', 1),
  ((select id from courses where slug = 'css-layout'), 'Flexbox', 'Flexible box model layout', 2);

-- Python Basics Modules
insert into modules (course_id, title, description, position) values
  ((select id from courses where slug = 'python-basics'), 'Syntax and Variables', 'Python syntax, variables, and data types', 1),
  ((select id from courses where slug = 'python-basics'), 'Functions', 'Functions and modules', 2);

-- SQL Foundations Modules
insert into modules (course_id, title, description, position) values
  ((select id from courses where slug = 'sql-foundations'), 'Basic Queries', 'SELECT, WHERE, ORDER BY', 1),
  ((select id from courses where slug = 'sql-foundations'), 'Joins', 'INNER, LEFT, RIGHT joins', 2);

-- HTML Lessons (Module 1: Getting Started)
insert into lessons (module_id, title, description, position, slug) values
  ((select id from modules where title = 'Getting Started' and course_id = (select id from courses where slug = 'html-fundamentals')), 'What is HTML?', 'Introduction to HTML and its purpose', 1, 'what-is-html'),
  ((select id from modules where title = 'Getting Started' and course_id = (select id from courses where slug = 'html-fundamentals')), 'Document Structure', 'HTML document structure with doctype, html, head, and body', 2, 'document-structure');

-- HTML Lessons (Module 2: Semantic HTML)
insert into lessons (module_id, title, description, position, slug) values
  ((select id from modules where title = 'Semantic HTML' and course_id = (select id from courses where slug = 'html-fundamentals')), 'Semantic Elements', 'header, nav, main, section, article, footer', 1, 'semantic-elements');

-- CSS Lessons (Module: CSS Basics)
insert into lessons (module_id, title, description, position, slug) values
  ((select id from modules where title = 'CSS Basics' and course_id = (select id from courses where slug = 'css-layout')), 'Selectors', 'CSS selectors and specificity', 1, 'selectors');

-- CSS Lessons (Module: Flexbox)
insert into lessons (module_id, title, description, position, slug) values
  ((select id from modules where title = 'Flexbox' and course_id = (select id from courses where slug = 'css-layout')), 'Flex Container', 'Flexible box model layout', 1, 'flex-container');

-- Python Lessons
insert into lessons (module_id, title, description, position, slug) values
  ((select id from modules where title = 'Syntax and Variables' and course_id = (select id from courses where slug = 'python-basics')), 'Variables', 'Python variables and data types', 1, 'variables'),
  ((select id from modules where title = 'Functions' and course_id = (select id from courses where slug = 'python-basics')), 'Functions', 'Defining and calling functions', 1, 'functions');

-- SQL Lessons
insert into lessons (module_id, title, description, position, slug) values
  ((select id from modules where title = 'Basic Queries' and course_id = (select id from courses where slug = 'sql-foundations')), 'SELECT Statement', 'Basic SELECT queries', 1, 'select-statement'),
  ((select id from modules where title = 'Joins' and course_id = (select id from courses where slug = 'sql-foundations')), 'Inner Join', 'INNER JOIN syntax', 1, 'inner-join');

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
insert into content_blocks (lesson_id, type, title, content, position) values
  ((select id from lessons where slug = 'what-is-html'), 'text', 'Introduction to HTML', '<p>HTML (HyperText Markup Language) is the standard markup language for creating web pages. It describes the structure of a web page using a series of elements.</p><p>HTML elements are represented by tags, such as <code><h1></code>, <code><p></code>, <code><div></code>, etc. Browsers do not display the HTML tags, but use them to render the content of the page.</p>', 1),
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
</html>', 2);

-- Lesson 2: Document Structure
insert into content_blocks (lesson_id, type, title, content, position) values
  ((select id from lessons where slug = 'document-structure'), 'text', 'HTML Document Structure', '<p>An HTML document has a specific structure that must be followed for browsers to correctly render the page.</p><h3>The Required Parts:</h3><ul><li><strong><!DOCTYPE html></strong> - Declares the document type as HTML5</li><li><strong><html></strong> - The root element of the page</li><li><strong><head></strong> - Contains meta-information about the document</li><li><strong><body></strong> - Contains the visible page content</li></ul>', 1),
  ((select id from lessons where slug = 'document-structure'), 'diagram', 'Document Tree', 'html\n├── head\n│   ├── meta charset\n│   ├── meta viewport\n│   └── title\n└── body\n    ├── h1\n    ├── p\n    └── div\n        ├── header\n        ├── main\n        └── footer', 2);

-- Lesson 3: Semantic Elements
insert into content_blocks (lesson_id, type, title, content, position) values
  ((select id from lessons where slug = 'semantic-elements'), 'text', 'Semantic HTML Elements', '<p>Semantic elements clearly describe their meaning to both the browser and the developer.</p><h3>Common Semantic Elements:</h3><ul><li><strong><header></strong> - Header for a document or section</li><li><strong><nav></strong> - Navigation links</li><li><strong><main></strong> - Main content of the document</li><li><strong><section></strong> - A section in a document</li><li><strong><article></strong> - Independent, self-contained content</li><li><strong><aside></strong> - Content aside from the main content</li><li><strong><footer></strong> - Footer for a document or section</li></ul>', 1),
  ((select id from lessons where slug = 'semantic-elements'), 'code-example', 'Semantic Page Structure', '<body>\n  <header>\n    <h1>Site Title</h1>\n    <nav>\n      <ul>\n        <li><a href="/">Home</a></li>\n        <li><a href="/about">About</a></li>\n      </ul>\n    </nav>\n  </header>\n  <main>\n    <article>\n      <h2>Article Title</h2>\n      <p>Article content...</p>\n    </article>\n  </main>\n  <footer>\n    <p>&copy; 2024 My Site</p>\n  </footer>\n</body>', 2);

-- Lesson 4: CSS Selectors
insert into content_blocks (lesson_id, type, title, content, position) values
  ((select id from lessons where slug = 'selectors'), 'text', 'CSS Selectors and Specificity', '<p>CSS selectors are patterns used to select the elements you want to style.</p><h3>Basic Selectors:</h3><ul><li><strong>Element selector</strong> - <code>p</code> selects all <p> elements</li><li><strong>Class selector</strong> - <code>.intro</code> selects all elements with class="intro"</li><li><strong>ID selector</strong> - <code>#header</code> selects the element with id="header"</li><li><strong>Universal selector</strong> - <code>*</code> selects all elements</li></ul><h3>Specificity:</h3><p>When multiple selectors target the same element, the one with higher specificity wins. Specificity is calculated as: Inline styles > IDs > Classes/Attributes > Elements.</p>', 1);

-- Lesson 5: Flex Container
insert into content_blocks (lesson_id, type, title, content, position) values
  ((select id from lessons where slug = 'flex-container'), 'text', 'Flexible Box Layout', '<p>Flexbox is a one-dimensional layout method for arranging items in rows or columns.</p><h3>Container Properties:</h3><ul><li><strong>display: flex</strong> - Defines a flex container</li><li><strong>flex-direction</strong> - row, row-reverse, column, column-reverse</li><li><strong>justify-content</strong> - Alignment on main axis</li><li><strong>align-items</strong> - Alignment on cross axis</li><li><strong>flex-wrap</strong> - Whether items should wrap</li></ul>', 1),
  ((select id from lessons where slug = 'flex-container'), 'code-example', 'Flex Container Example', '.container {\n  display: flex;\n  flex-direction: row;\n  justify-content: space-between;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 1rem;\n}', 2);

-- Lesson 6: Python Variables
insert into content_blocks (lesson_id, type, title, content, position) values
  ((select id from lessons where slug = 'variables'), 'text', 'Python Variables and Data Types', '<p>Variables are containers for storing data values. Python has no command for declaring a variable - it is created the moment you first assign a value to it.</p><h3>Common Data Types:</h3><ul><li><strong>str</strong> - Text data: <code>"Hello"</code></li><li><strong>int</strong> - Integers: <code>42</code></li><li><strong>float</strong> - Decimals: <code>3.14</code></li><li><strong>bool</strong> - True/False: <code>True</code></li><li><strong>list</strong> - Ordered collection: <code>[1, 2, 3]</code></li><li><strong>dict</strong> - Key-value pairs: <code>{"name": "Alice"}</code></li></ul>', 1);

-- Lesson 7: Python Functions
insert into content_blocks (lesson_id, type, title, content, position) values
  ((select id from lessons where slug = 'functions'), 'text', 'Defining and Calling Functions', '<p>A function is a block of code that performs a specific task. Functions help avoid repetition and make code reusable.</p><h3>Function Syntax:</h3><pre><code>def function_name(parameters):\n    # code block\n    return result</code></pre>', 1),
  ((select id from lessons where slug = 'functions'), 'code-example', 'Function Examples', '# Simple function\ndef greet(name):\n    return f"Hello, {name}!"\n\n# Function with default parameter\ndef greet(name, greeting="Hello"):\n    return f"{greeting}, {name}!"\n\n# Calling functions\nprint(greet("Alice"))\nprint(greet("Bob", "Hi"))', 2);

-- Lesson 8: SQL SELECT Statement
insert into content_blocks (lesson_id, type, title, content, position) values
  ((select id from lessons where slug = 'select-statement'), 'text', 'Basic SELECT Queries', '<p>The SELECT statement is used to select data from a database.</p><h3>Syntax:</h3><pre><code>SELECT column1, column2, ...\nFROM table_name;\n\n-- Select all columns\nSELECT * FROM table_name;</code></pre><h3>Common Clauses:</h3><ul><li><strong>WHERE</strong> - Filter records</li><li><strong>ORDER BY</strong> - Sort results</li><li><strong>LIMIT</strong> - Limit number of rows returned</li></ul>', 1),
  ((select id from lessons where slug = 'select-statement'), 'code-example', 'SELECT Examples', '-- Select specific columns\nSELECT first_name, last_name FROM users;\n\n-- Select all columns\nSELECT * FROM users;\n\n-- With WHERE clause\nSELECT * FROM users WHERE age > 18;\n\n-- With ORDER BY\nSELECT * FROM users ORDER BY last_name ASC;\n\n-- With LIMIT\nSELECT * FROM users LIMIT 10;', 2);

-- Lesson 9: SQL Inner Join
insert into content_blocks (lesson_id, type, title, content, position) values
  ((select id from lessons where slug = 'inner-join'), 'text', 'INNER JOIN Syntax', '<p>An INNER JOIN returns records that have matching values in both tables.</p><h3>Syntax:</h3><pre><code>SELECT column_name(s)\nFROM table1\nINNER JOIN table2\nON table1.column_name = table2.column_name;</code></pre>', 1),
  ((select id from lessons where slug = 'inner-join'), 'code-example', 'INNER JOIN Example', '-- Users and their orders\nSELECT users.name, orders.order_date, orders.total\nFROM users\nINNER JOIN orders ON users.id = orders.user_id;\n\n-- Multiple joins\nSELECT users.name, orders.order_date, products.name as product_name\nFROM users\nINNER JOIN orders ON users.id = orders.user_id\nINNER JOIN order_items ON orders.id = order_items.order_id\nINNER JOIN products ON order_items.product_id = products.id;', 2);

-- Python Hello World challenge for functions lesson
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id) values
  ('coding', 'beginner', 'backend', 'Python Hello World', 'Write a function that returns "Hello, World!" and call it',
   '# Write your solution here
def hello_world():
    # TODO: Return "Hello, World!"
    pass

# Call the function and print the result
print(hello_world())',
   'def hello_world():
    return "Hello, World!"

print(hello_world())',
   (select id from lessons where slug = 'functions'));

-- Python Variables challenge
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id) values
  ('coding', 'beginner', 'backend', 'Python Variables', 'Create variables of different types and print them',
   '# Create variables of different types
# TODO: Create a string, integer, float, boolean, and list
name =
age =
height =
is_student =
fruits =

# Print all variables
print(name, age, height, is_student, fruits)',
   'name = "Alice"
age = 25
height = 5.5
is_student = True
fruits = ["apple", "banana", "orange"]

print(name, age, height, is_student, fruits)',
   (select id from lessons where slug = 'variables'));

-- SQL SELECT Statement challenge
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id) values
  ('coding', 'beginner', 'database', 'Basic SELECT Query', 'Write a SELECT query to get all users',
   '-- Write your SQL query here
-- Select all columns from the users table
',
   'SELECT * FROM users;',
   (select id from lessons where slug = 'select-statement'));

-- SQL Inner Join challenge
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id) values
  ('coding', 'beginner', 'database', 'INNER JOIN Query', 'Join users with their orders',
   '-- Write your SQL query here
-- Select user name and order date from users and orders tables
',
   'SELECT users.first_name, users.last_name, orders.order_date
FROM users
INNER JOIN orders ON users.id = orders.user_id;',
   (select id from lessons where slug = 'inner-join'));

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