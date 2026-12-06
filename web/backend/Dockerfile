FROM node:20-bookworm-slim

# Instalar Python 3 + dependencias nativas mínimas para OpenCV / TFLite
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    python3-venv \
    libglib2.0-0 \
    libgl1 \
    && rm -rf /var/lib/apt/lists/*

# Entorno virtual Python liviano (sin TensorFlow completo)
RUN python3 -m venv /opt/venv \
    && /opt/venv/bin/pip install --no-cache-dir --upgrade pip \
    && /opt/venv/bin/pip install --no-cache-dir \
       numpy \
       opencv-python-headless \
       ai-edge-litert

ENV PYTHON_PATH=/opt/venv/bin/python
ENV NODE_ENV=production

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]
