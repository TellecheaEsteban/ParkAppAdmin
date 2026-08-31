# ParkAppAdmin — dev/build image
#
# Contains everything needed to run the Metro dev server and to build the
# Android app (APK/AAB) WITHOUT installing Node, the JDK, or the Android SDK
# on the host machine:
#   - Node 22 (matches .mise.toml)
#   - OpenJDK 17 (required by the Android Gradle Plugin used by RN 0.86 / Expo 57)
#   - Android SDK cmdline-tools + platform-tools
#   - Android platform 35 / build-tools 35.0.0 / NDK 27.1.12297006
#     (Expo SDK 57 / expo-modules-autolinking defaults — see android/app/build.gradle
#     after `expo prebuild`, which reads rootProject.ext.{compileSdk,targetSdk,ndk}Version)
#
# NOTE: there is intentionally no Android emulator / GUI in this image. Use it to:
#   1. run the Metro bundler (JS side), and
#   2. build APK/AAB files for install on a physical device or an emulator
#      running on the host.

FROM node:22-bookworm

ARG ANDROID_CMDLINE_TOOLS_VERSION=11076708
ARG ANDROID_PLATFORM_VERSION=35
ARG ANDROID_BUILD_TOOLS_VERSION=35.0.0
ARG ANDROID_NDK_VERSION=27.1.12297006
ARG UID=1000
ARG GID=1000

ENV DEBIAN_FRONTEND=noninteractive \
    LANG=C.UTF-8

# --- OS deps -----------------------------------------------------------
RUN apt-get update && apt-get install -y --no-install-recommends \
      openjdk-17-jdk-headless \
      unzip \
      curl \
      git \
      python3 \
    && rm -rf /var/lib/apt/lists/*

ENV JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
ENV PATH="${JAVA_HOME}/bin:${PATH}"

# --- Android SDK ---------------------------------------------------------
ENV ANDROID_SDK_ROOT=/opt/android-sdk
ENV ANDROID_HOME=${ANDROID_SDK_ROOT}
ENV PATH="${ANDROID_SDK_ROOT}/cmdline-tools/latest/bin:${ANDROID_SDK_ROOT}/platform-tools:${PATH}"

RUN mkdir -p "${ANDROID_SDK_ROOT}/cmdline-tools" \
    && curl -fsSL -o /tmp/cmdline-tools.zip \
      "https://dl.google.com/android/repository/commandlinetools-linux-${ANDROID_CMDLINE_TOOLS_VERSION}_latest.zip" \
    && unzip -q /tmp/cmdline-tools.zip -d "${ANDROID_SDK_ROOT}/cmdline-tools" \
    && mv "${ANDROID_SDK_ROOT}/cmdline-tools/cmdline-tools" "${ANDROID_SDK_ROOT}/cmdline-tools/latest" \
    && rm /tmp/cmdline-tools.zip

RUN yes | sdkmanager --licenses > /dev/null 2>&1 || true \
    && sdkmanager --install \
      "platform-tools" \
      "platforms;android-${ANDROID_PLATFORM_VERSION}" \
      "build-tools;${ANDROID_BUILD_TOOLS_VERSION}" \
      "ndk;${ANDROID_NDK_VERSION}" \
    && yes | sdkmanager --licenses > /dev/null 2>&1 || true

# --- Non-root user matching the host UID/GID (avoids root-owned files
#     showing up in the bind-mounted project on Linux hosts) -------------
RUN if getent passwd node > /dev/null; then userdel -r node 2>/dev/null || true; fi \
    && groupadd -g ${GID} appuser \
    && useradd -m -u ${UID} -g ${GID} -s /bin/bash appuser \
    && chown -R appuser:appuser ${ANDROID_SDK_ROOT}

ENV GRADLE_USER_HOME=/home/appuser/.gradle
RUN mkdir -p ${GRADLE_USER_HOME} && chown -R appuser:appuser /home/appuser

USER appuser
WORKDIR /app

EXPOSE 8081 19000 19001 19002

CMD ["npx", "expo", "start"]
