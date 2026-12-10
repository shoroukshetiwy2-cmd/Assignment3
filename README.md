# Assignment 3

## Part 1 · Node.js internals

### 1. What is the Node.js event loop?

The event loop coordinates asynchronous work while JavaScript runs on a single thread in a typical Node.js process. After the initial script runs, the loop processes ready callbacks through phases such as timers, poll (I/O), check (`setImmediate`), and close callbacks. A timer's delay is the earliest it becomes eligible to run, so a busy JavaScript thread can make it run later.

### 2. What is libuv and what role does it play?

libuv is a cross-platform C library that implements the event loop, integrates with operating-system I/O facilities, and provides a worker thread pool. Node.js uses it to expose consistent asynchronous APIs on different operating systems. V8 executes the JavaScript.

### 3. How does Node.js handle asynchronous operations under the hood?

Node.js hands the work to the mechanism appropriate for the operation. Network sockets typically use the operating system's asynchronous polling or completion facilities. Operations such as asynchronous file reads and `dns.lookup()` typically use libuv's worker pool. The JavaScript call returns while the work is pending. When the result is ready, Node.js can run the registered callback or settle a promise, allowing its continuation to run as a microtask.

### 4. How do the call stack, event queue, and event loop differ?

- **Call stack** holds JavaScript functions currently executing. Each call adds a frame and each return removes one.
- **Event queues** hold callbacks waiting for their turn, such as ready I/O callbacks and timers. Different event-loop phases have their own callback handling.
- **Event loop** advances through phases and runs ready callbacks on the JavaScript thread. Node.js also processes `process.nextTick` and promise microtasks at checkpoints between callbacks.

### 5. What is the Node.js thread pool and how do you configure it?

libuv's shared thread pool runs work such as asynchronous filesystem operations, `dns.lookup()`, and certain crypto and compression operations. It defaults to four workers. Set `UV_THREADPOOL_SIZE` in the environment before launching Node.js, for example `UV_THREADPOOL_SIZE=8 node server.js` in a POSIX shell. Setting it during JavaScript execution can be too late because the pool may already be initialized.

### 6. How does Node.js handle blocking and non-blocking code?

A blocking operation keeps the JavaScript thread busy until it finishes, delaying other requests, callbacks, and timers. Examples include `fs.readFileSync()` and a long CPU-intensive loop. A non-blocking operation such as `fs.promises.readFile()` returns a pending promise so the event loop can continue serving other work. Awaiting that promise suspends only the current async function. CPU-heavy JavaScript can be moved to a worker thread to keep the main thread responsive.

## Part 2 · Express CRUD API

Install dependencies and start the server with Node.js 18 or later.

```sh
npm ci
npm start
```

The default URL is `http://localhost:3000`. The server uses `node:fs/promises` to read and write `users.json`. User records are stored in an object keyed by numeric ID. List and filter responses serialize records as JSON arrays to match the assignment examples.

| Request | Input | Result |
| --- | --- | --- |
| `POST /user` | JSON with `name`, `age`, and `email` | Creates a user. Duplicate email addresses return 409. |
| `PATCH /user/:id` | JSON with any of `name`, `age`, or `email` | Updates the provided fields. |
| `DELETE /user/:id` | ID in the path | Deletes the user. |
| `DELETE /user` | JSON with `id` | Deletes the user. |
| `GET /user/getByName?name=ali` | Name query parameter | Returns the first case-insensitive exact match. |
| `GET /user` | | Returns all users. |
| `GET /user/filter?minAge=25` | Minimum age query parameter | Returns users aged 25 or older. |
| `GET /user/:id` | ID in the path | Returns the matching user. |

Import [Assignment3.postman_collection.json](Assignment3.postman_collection.json) into Postman. Start with **Add User**, which saves the created ID for the other requests. The two delete requests are alternatives for the same user. Create a fresh user before trying the second delete method.

## Bonus · Longest Common Prefix

[bonus.js](bonus.js) contains the JavaScript solution for [LeetCode 14](https://leetcode.com/problems/longest-common-prefix/). It starts with the first string as the candidate prefix and shortens the candidate after each comparison. It uses constant working space apart from the returned string.
