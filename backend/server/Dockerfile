# Use Node.js official image
FROM node:20-slim

# Set working directory
WORKDIR /app

# Copy package files first for better caching
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy the rest of the application code
COPY . .

# Build the application
RUN npm run build

# Expose the port (matches render.yaml)
EXPOSE 5000

# Start the application
CMD ["npm", "start"]
