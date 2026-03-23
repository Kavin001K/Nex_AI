# Use Node.js official image
FROM node:20-slim

# Set working directory to the repository root
WORKDIR /app

# Copy the entire repository structure to preserve relative paths between frontend and backend
COPY . .

# Move into the backend server directory
WORKDIR /app/backend/server

# Install dependencies based on backend/server/package.json
RUN npm install

# Build the application
RUN npm run build

# Expose the port (matches render.yaml)
EXPOSE 5000

# Start the application
CMD ["npm", "start"]

