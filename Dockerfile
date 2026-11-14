FROM python:3.11-slim
WORKDIR /code
COPY requirements-app.txt .
RUN pip install --no-cache-dir -r requirements-app.txt
COPY app ./app
EXPOSE 8000
# some hosts inject $PORT — adapt the port if your platform requires it
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
