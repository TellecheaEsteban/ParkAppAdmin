# ParkAppAdmin — Docker helpers
#
# Run these from anywhere (`make -C docker <target>` from the repo root, or
# `cd docker && make <target>`). No Node/JDK/Android SDK install needed on
# the host — everything runs inside the `parkappadmin-native:dev` image.
#
# Common flow for a new collaborator:
#   make build      # build the dev/build image (first time, or after native deps change)
#   make prebuild   # generate android/ from app.json (first time, or after config changes)
#   make apk        # build a debug APK -> android/app/build/outputs/apk/debug/app-debug.apk
#   (install the APK on a device, then:)
#   make up         # start the Metro dev server the dev client connects to

SHELL := /bin/bash
COMPOSE_FILE := $(dir $(abspath $(lastword $(MAKEFILE_LIST))))docker-compose.yml
ENV_FILE := $(dir $(abspath $(lastword $(MAKEFILE_LIST))))../.env
ENV_EXAMPLE := $(dir $(abspath $(lastword $(MAKEFILE_LIST))))../.env.example

export HOST_UID := $(shell id -u)
export HOST_GID := $(shell id -g)

DC := docker compose -f $(COMPOSE_FILE)

.PHONY: help build up down shell android-shell logs install prebuild apk-debug apk-release aab clean prune

help:
		@echo "Targets: build up down shell android-shell logs install prebuild apk-debug apk-release aab clean prune"

# Copies .env.example -> .env on first run so `docker compose` (which
# requires env_file to exist) doesn't fail for a fresh clone.
$(ENV_FILE):
	@if [ ! -f "$(ENV_FILE)" ]; then \
		cp "$(ENV_EXAMPLE)" "$(ENV_FILE)"; \
		echo "Created .env from .env.example — edit it with your API URL."; \
	fi

build: $(ENV_FILE)
	$(DC) build

## Start the Metro dev server (foreground, Ctrl+C to stop).
up: $(ENV_FILE)
	$(DC) up app

down:
	$(DC) down

## Shell into the app container, useful for debugging.
shell: $(ENV_FILE)
	$(DC) run --rm app bash

## Shell into the android (build) container.
android-shell: $(ENV_FILE)
	$(DC) run --rm android bash

logs:
	$(DC) logs -f app

## Install/refresh JS deps inside the container (writes to the node_modules volume).
install: $(ENV_FILE)
	$(DC) run --rm android npm install

## Generate android/ (and ios/) from app.json. Re-run after editing app.json
## plugins/native config, or on a fresh clone (android/ is gitignored).
prebuild: $(ENV_FILE)
	$(DC) run --rm android npx expo prebuild --platform android

## Debug APK — no signing config needed. Output:
## android/app/build/outputs/apk/debug/app-debug.apk
apk-debug: $(ENV_FILE)
	$(DC) run --rm android sh -c "cd android && ./gradlew assembleDebug"
	@echo "APK: android/app/build/outputs/apk/debug/app-debug.apk"

## Release APK — requires a signing keystore configured in android/app,
## otherwise Gradle will fail.
apk-release: $(ENV_FILE)
	$(DC) run --rm android sh -c "cd android && ./gradlew assembleRelease"
	@echo "APK: android/app/build/outputs/apk/release/app-release.apk"

## Android App Bundle for Play Store submission (also needs signing).
aab: $(ENV_FILE)
	$(DC) run --rm android sh -c "cd android && ./gradlew bundleRelease"
	@echo "AAB: android/app/build/outputs/bundle/release/app-release.aab"

## Clean Gradle build outputs (keeps the android/ project itself).
clean: $(ENV_FILE)
	$(DC) run --rm android sh -c "cd android && ./gradlew clean"

## Remove containers, networks and the node_modules/gradle-cache volumes.
prune:
	$(DC) down -v
