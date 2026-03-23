# Use Node.js official image
FROM node:20-slim

# Set working directory to the repository root
WORKDIR /app

# Copy the entire repository structure
COPY . .

# Build the frontend
WORKDIR /app/frontend
RUN npm install
# Export for all platforms to ensure manifest.json exists for ios/android/web
RUN npx expo export --output-dir static-build

# Move into the backend server directory
WORKDIR /app/backend/server
RUN npm install
RUN npm run build

# Expose the port (matches render.yaml)
EXPOSE 5000

# Start the application
CMD ["npm", "start"]

