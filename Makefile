.PHONY: dev-gui

dev-gui:
	@set -eu; \
	stop_dev_gui() { \
		if [ -n "$${backend_pid:-}" ]; then kill "$$backend_pid" 2>/dev/null || true; fi; \
		if [ -n "$${frontend_pid:-}" ]; then kill "$$frontend_pid" 2>/dev/null || true; fi; \
		wait 2>/dev/null || true; \
	}; \
	trap stop_dev_gui INT TERM EXIT; \
	(cd backend && exec mvn spring-boot:run) & backend_pid=$$!; \
	(cd fronted && exec npm run dev) & frontend_pid=$$!; \
	wait $$backend_pid $$frontend_pid
