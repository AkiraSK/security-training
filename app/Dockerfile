# 型チェック用の段。お店の起動には使わない。作る側がコードを変えたときに、次で型チェックする
#   docker build --target typecheck ./app
# 型の誤りがあればビルドが失敗し、終了コードが 0 以外になる
FROM node:24-alpine AS typecheck
WORKDIR /app
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci
COPY src ./src
RUN npm run typecheck

# 練習用のお店を動かすコンテナ。Node.js 24 は TypeScript のファイルをそのまま実行できる
# docker compose は最後の段（この段）を使う
FROM node:24-alpine
WORKDIR /app
COPY src ./src
# root ではなく、権限の少ないユーザーで動かす
USER node
EXPOSE 3000 3001
CMD ["node", "--disable-warning=ExperimentalWarning", "src/server.ts"]
