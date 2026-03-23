FROM node:20-slim

WORKDIR /app

# Copy only package files first (for caching)
# In this structure, we'll need to copy frontend and backend package.jsons too if we want to pre-install
COPY package*.json ./
COPY frontend/package*.json ./frontend/
COPY backend/server/package*.json ./backend/server/

# Install dependencies
RUN npm install
RUN cd frontend && npm install
RUN cd backend/server && npm install

# Copy full project
COPY . .

# Build frontend and backend
WORKDIR /app/frontend
RUN npm run build

WORKDIR /app/backend/server
RUN npm run build

# Expose port (matches render.yaml)
EXPOSE 5000

# Start app
WORKDIR /app
CMD ["npm", "start"]
