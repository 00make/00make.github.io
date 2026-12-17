FROM ruby:3.3.14-slim@sha256:cda9dadf8f3f78c2e0021dc2932170ddf461ff1269ab96e0f931320a315c7b7c

# Non-root user configuration (override USERID/GROUPID via build args on Linux hosts if needed)
ARG GROUPID=1000
ARG GROUPNAME=ruby
ARG USERID=1000
ARG USERNAME=jekyll

ENV DEBIAN_FRONTEND=noninteractive

LABEL authors="Amir Pourmand,George Araújo" \
      description="Docker image for al-folio academic template" \
      maintainer="Amir Pourmand"

# Add a non-root user to the image with a specific group and user id
RUN groupadd -g "$GROUPID" "$GROUPNAME" && \
    useradd -u "$USERID" -m -g "$GROUPNAME" "$USERNAME"

# install system dependencies
RUN apt-get update -y && \
    apt-get install -y --no-install-recommends \
        build-essential \
        curl \
        git \
        imagemagick \
        inotify-tools \
        locales \
        nodejs \
        procps \
        python3-pip \
        zlib1g-dev && \
    pip --no-cache-dir install --break-system-packages nbconvert==7.18.0

# clean up
RUN apt-get clean && \
    apt-get autoremove && \
    rm -rf /var/lib/apt/lists/* /var/cache/apt/archives/* /tmp/*

# set the locale
RUN sed -i '/en_US.UTF-8/s/^# //g' /etc/locale.gen && \
    locale-gen

# set environment variables
ENV EXECJS_RUNTIME=Node \
    JEKYLL_ENV=production \
    LANG=en_US.UTF-8 \
    LANGUAGE=en_US:en \
    LC_ALL=en_US.UTF-8

# create a directory for the jekyll site
RUN mkdir -p /srv/jekyll

# copy the Gemfile and Gemfile.lock to the image
COPY Gemfile.lock /srv/jekyll/
COPY Gemfile /srv/jekyll/

# set the working directory
WORKDIR /srv/jekyll

# install jekyll and dependencies pinned to Gemfile.lock
RUN gem install --no-document jekyll:4.4.1 bundler:4.0.6
RUN bundle install --no-cache

EXPOSE 8080

COPY --chown=$USERNAME:$GROUPNAME bin/entry_point.sh /tmp/entry_point.sh

# set ownership of site, bundle, and entrypoint paths to the non-root user
RUN chmod +x /tmp/entry_point.sh && \
    chown -R "$USERNAME:$GROUPNAME" /srv/jekyll /usr/local/bundle

USER $USERNAME

CMD ["/tmp/entry_point.sh"]
