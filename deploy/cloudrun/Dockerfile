FROM node:24-slim AS front
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web ./
RUN npm run build

FROM ruby:3.3-slim
ENV BUNDLE_WITHOUT=development:test
WORKDIR /app
COPY Gemfile ./
RUN bundle install && gem install webrick -v "~> 1.9"
COPY lib lib
COPY data data
COPY api api
COPY deploy/cloudrun/cabecalhos.json deploy/cloudrun/servidor.rb ./
COPY --from=front /app/web/dist dist
ENV PORT=8080
CMD ["ruby", "servidor.rb", "dist"]
