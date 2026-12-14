# Container
CONTAINER_DEV_NAME =  pm-web-dev
CONTAINER_PROD_NAME = pm-web-prod

# Port
PORT_DEVELOPMENT = 7701
PORT_PRODCUTION = 7701
#  ============= Development CLI ===============
create-dev-container:
	pm2 serve dist $(PORT_DEVELOPMENT) --spa --name $(CONTAINER_DEV_NAME)

dev-restart-manager:
	pm2 restart $(CONTAINER_DEV_NAME)

dev-build:
	npm run build

dev-build-and-restart: dev-build dev-restart-manager