# zchan services for Fly.io. Built from the bundle deploy/fly/deploy.sh stages: the
# x86_64 Linux binaries from deploy/build-linux.sh (glibc 2.36, so Debian 12), run.sh
# and the demo upstream API.
FROM caddy:2.8.4-alpine AS caddy

FROM debian:12-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl python3 util-linux \
 && rm -rf /var/lib/apt/lists/* \
 && useradd --system --home-dir /var/lib/zchan --shell /usr/sbin/nologin zchan
COPY --from=caddy /usr/bin/caddy /usr/bin/caddy
COPY bin/ /opt/zchan/bin/
COPY run.sh upstream.py /opt/zchan/
COPY Caddyfile /etc/caddy/Caddyfile
COPY start.sh /usr/local/bin/start.sh
RUN chmod 0755 /usr/local/bin/start.sh /opt/zchan/run.sh /opt/zchan/bin/*
ENV XDG_DATA_HOME=/tmp/caddy \
    XDG_CONFIG_HOME=/tmp/caddy
EXPOSE 8080
CMD ["/usr/local/bin/start.sh"]
