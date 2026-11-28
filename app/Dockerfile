# 練習用のお店を動かすコンテナ。Node.js 24 は TypeScript のファイルをそのまま実行できる
FROM node:24-alpine
WORKDIR /app
COPY src ./src
# root ではなく、権限の少ないユーザーで動かす
USER node
EXPOSE 3000 3001
CMD ["node", "--disable-warning=ExperimentalWarning", "src/server.ts"]
