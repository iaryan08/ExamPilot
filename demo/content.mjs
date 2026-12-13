// Original study material written for demos and accuracy checks. Plain ASCII only.
export const notes = {
  file: 'DBMS notes (sample).pdf',
  title: 'DBMS notes (sample)',
  pages: [
    ['Keys in the relational model',
      'A relation is a table of rows called tuples and columns called attributes. A superkey is any set of attributes that identifies a tuple uniquely. A candidate key is a minimal superkey: removing any attribute from it loses uniqueness. One candidate key is chosen as the primary key, and the others are called alternate keys.',
      'A primary key can never contain NULL. This rule is called entity integrity. A foreign key is a set of attributes in one relation that refers to the primary key of another relation. Referential integrity requires every foreign key value to match an existing primary key value or be NULL.'],
    ['Functional dependencies and first normal form',
      'A functional dependency X -> Y holds when two tuples that agree on X must also agree on Y. A partial dependency is one where a non-key attribute depends on only part of a composite candidate key. A transitive dependency is one where a non-key attribute depends on another non-key attribute.',
      'A relation is in first normal form (1NF) when every attribute holds a single atomic value. Repeating groups, such as several phone numbers in one field, break 1NF and are moved into separate rows or a separate table.'],
    ['Second, third and Boyce-Codd normal forms',
      'A relation is in second normal form (2NF) when it is in 1NF and has no partial dependency. A relation is in third normal form (3NF) when it is in 2NF and has no transitive dependency. For example, in Student(roll, dept_id, dept_name), dept_name depends on dept_id, which depends on roll. Splitting it into Student(roll, dept_id) and Department(dept_id, dept_name) gives 3NF.',
      'Boyce-Codd normal form (BCNF) is stricter: for every non-trivial functional dependency X -> Y, X must be a superkey. A relation can be in 3NF but not in BCNF when Y is part of a candidate key.'],
    ['Transactions and ACID properties',
      'A transaction is a sequence of operations treated as one logical unit of work. Atomicity means either all of its operations happen or none of them do. Consistency means a transaction takes the database from one valid state to another. Isolation means concurrent transactions do not see each other\'s unfinished changes. Durability means committed changes survive a crash.',
      'The recovery manager provides atomicity and durability using a write-ahead log: the log record is written to disk before the data page it describes. COMMIT makes the changes permanent and ROLLBACK undoes them.'],
    ['Concurrency control and two phase locking',
      'Without control, concurrent transactions cause lost updates, dirty reads and unrepeatable reads. A shared lock allows reading and an exclusive lock allows writing. In two phase locking (2PL), a transaction has a growing phase in which it only acquires locks, followed by a shrinking phase in which it only releases them.',
      '2PL guarantees conflict serializability but can cause deadlock, where transactions wait for each other forever. A deadlock is found using a wait-for graph: a cycle means deadlock, and one transaction is chosen as the victim and rolled back. Strict 2PL holds all exclusive locks until commit, which also prevents cascading rollbacks.'],
    ['Indexing with B trees and B+ trees',
      'An index is an extra structure that speeds up search at the cost of extra space and slower inserts. In a B tree, both internal nodes and leaf nodes store record pointers. In a B+ tree, record pointers are stored only in the leaf nodes, and the leaves are linked together in a list.',
      'Because internal nodes of a B+ tree hold only keys, each node holds more keys, so the tree is shallower and needs fewer disk reads. The linked leaves make range queries efficient. A clustered index decides the physical order of rows, so a table can have only one clustered index.'],
    ['Joins in SQL',
      'An inner join returns only the rows that match in both tables. A left outer join returns every row of the left table and fills NULL where the right table has no match. A right outer join does the same for the right table, and a full outer join keeps unmatched rows from both sides.',
      'A cross join pairs every row of one table with every row of the other. A self join joins a table with itself, for example to list each employee beside their manager. A natural join matches all columns that have the same name, which can be risky when a new column is added.'],
    ['Views, triggers and stored procedures',
      'A view is a saved query that behaves like a virtual table. It stores no data of its own and is useful for hiding columns and simplifying queries. A materialized view stores its result and must be refreshed.',
      'A trigger is code that the database runs automatically before or after an insert, update or delete. A stored procedure is a named program kept in the database and called explicitly. Triggers suit rules that must always be enforced, while procedures suit operations an application starts on purpose.'],
  ],
};

const paper = (file, heading, questions) => ({ file, title: file.replace('.pdf', ''), heading, questions });

export const papers = [
  paper('Sample paper 2024 (demo).pdf', 'Database Management Systems - Sample paper 2024 (practice only)', [
    ['Define third normal form and explain it with an example.', 7],
    ['What are the ACID properties of a transaction?', 5],
    ['Explain two phase locking. Can it lead to deadlock?', 8],
    ['Differentiate between a B tree and a B+ tree.', 6],
    ['What is a candidate key? How is it different from a superkey?', 4],
    ['Explain the types of outer join with examples.', 5],
  ]),
  paper('Sample paper 2025 (demo).pdf', 'Database Management Systems - Sample paper 2025 (practice only)', [
    ['How does BCNF differ from third normal form?', 7],
    ['Why is a write-ahead log needed for atomicity and durability?', 5],
    ['Describe strict two phase locking and the problem it prevents.', 6],
    ['Why are B+ trees preferred for database indexes?', 8],
    ['What is a partial dependency? Which normal form removes it?', 4],
    ['What is a view? How does a materialized view differ from it?', 5],
  ]),
];
