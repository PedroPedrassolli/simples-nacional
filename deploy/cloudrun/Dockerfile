FROM node:24-slim AS front
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web ./
RUN npm run build
RUN apt-get update && apt-get install -y --no-install-recommends brotli && rm -rf /var/lib/apt/lists/* \
  && find dist -type f -regex '.*\.\(html\|js\|css\|svg\|txt\|json\|xml\)' \
    -exec brotli --keep --best {} + -exec gzip --keep --best {} +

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
