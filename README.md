# ProScript ERP Backend

Production-ready Node.js and Express backend for ProScript ERP.

This codebase now uses ES modules throughout the backend source.

## Stack

- Node.js
- Express.js
- MongoDB + Mongoose
- JWT access and refresh tokens
- RBAC middleware
- bcryptjs password hashing

## Setup

1. Copy `.env.example` to `.env` and set your values.
2. Install dependencies with `npm install`.
3. Start the server with `npm run dev`.

## Phase 1 Scope

- Express app bootstrap
- MongoDB connection
- User and Role models
- Login, refresh-token, and logout APIs
- Authentication and authorization middleware
- Validation and global error handling

## Default Roles

- Super Admin
- Doctor
- Front Office
