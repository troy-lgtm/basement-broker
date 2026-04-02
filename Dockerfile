FROM node:20-slim

# Install build dependencies for better-sqlite3
RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source
COPY . .

# Build Next.js
RUN npm run build

# Create data directories
RUN mkdir -p data/attachments data/load-documents data/carrier-docs

# Expose port
EXPOSE 3000

# Start
ENV NODE_ENV=production
ENV PORT=3000
CMD ["npm", "start"]
