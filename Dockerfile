# 可选：容器化部署（Railway / 云服务器 / 其他支持 Docker 的平台）
FROM node:24-alpine
WORKDIR /app
COPY . .
ENV PORT=8080
EXPOSE 8080
CMD ["node", "server.js"]
