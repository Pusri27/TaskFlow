#include "UserController.h"
#include <drogon/orm/DbClient.h>
#include <json/json.h>
#include <drogon/utils/Utilities.h>

void UserController::registerUser(const drogon::HttpRequestPtr &req,
                                  std::function<void(const drogon::HttpResponsePtr &)> &&callback) {
    auto jsonPtr = req->getJsonObject();
    if (!jsonPtr || !jsonPtr->isMember("username") || !jsonPtr->isMember("password")) {
        Json::Value error;
        error["error"] = "Invalid request payload. 'username' and 'password' are required.";
        auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
        resp->setStatusCode(drogon::k400BadRequest);
        resp->addHeader("Access-Control-Allow-Origin", "*");
        callback(resp);
        return;
    }

    std::string username = (*jsonPtr)["username"].asString();
    std::string password = (*jsonPtr)["password"].asString();

    if (username.size() < 3 || password.size() < 6) {
        Json::Value error;
        error["error"] = "Username must be at least 3 characters and password at least 6 characters.";
        auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
        resp->setStatusCode(drogon::k400BadRequest);
        resp->addHeader("Access-Control-Allow-Origin", "*");
        callback(resp);
        return;
    }

    auto dbClient = drogon::app().getDbClient();
    
    // Check if user already exists in Neon DB
    dbClient->execSqlAsync(
        "SELECT id FROM users WHERE username = $1",
        [callback, dbClient, username, password](const drogon::orm::Result &result) {
            if (!result.empty()) {
                Json::Value error;
                error["error"] = "Username already taken";
                auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
                resp->setStatusCode(drogon::k409Conflict);
                resp->addHeader("Access-Control-Allow-Origin", "*");
                callback(resp);
                return;
            }

            // Insert new user into Neon DB
            std::string passHash = drogon::utils::getSha256(password); // Simple hash for demo
            dbClient->execSqlAsync(
                "INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id, username, created_at",
                [callback](const drogon::orm::Result &insertResult) {
                    Json::Value response;
                    response["message"] = "User registered successfully";
                    response["user"]["id"] = insertResult[0]["id"].as<int>();
                    response["user"]["username"] = insertResult[0]["username"].as<std::string>();
                    
                    auto resp = drogon::HttpResponse::newHttpJsonResponse(response);
                    resp->setStatusCode(drogon::k201Created);
                    resp->addHeader("Access-Control-Allow-Origin", "*");
                    callback(resp);
                },
                [callback](const drogon::orm::DrogonDbException &e) {
                    Json::Value error;
                    error["error"] = "Database insert error: " + std::string(e.base().what());
                    auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
                    resp->setStatusCode(drogon::k500InternalServerError);
                    resp->addHeader("Access-Control-Allow-Origin", "*");
                    callback(resp);
                },
                username, passHash
            );
        },
        [callback](const drogon::orm::DrogonDbException &e) {
            Json::Value error;
            error["error"] = "Database query error: " + std::string(e.base().what());
            auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
            resp->setStatusCode(drogon::k500InternalServerError);
            resp->addHeader("Access-Control-Allow-Origin", "*");
            callback(resp);
        },
        username
    );
}

void UserController::loginUser(const drogon::HttpRequestPtr &req,
                               std::function<void(const drogon::HttpResponsePtr &)> &&callback) {
    auto jsonPtr = req->getJsonObject();
    if (!jsonPtr || !jsonPtr->isMember("username") || !jsonPtr->isMember("password")) {
        Json::Value error;
        error["error"] = "Invalid payload. 'username' and 'password' are required.";
        auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
        resp->setStatusCode(drogon::k400BadRequest);
        resp->addHeader("Access-Control-Allow-Origin", "*");
        callback(resp);
        return;
    }

    std::string username = (*jsonPtr)["username"].asString();
    std::string password = (*jsonPtr)["password"].asString();
    std::string passHash = drogon::utils::getSha256(password);

    auto dbClient = drogon::app().getDbClient();
    dbClient->execSqlAsync(
        "SELECT id, username, password_hash FROM users WHERE username = $1",
        [callback, passHash](const drogon::orm::Result &result) {
            if (result.empty() || result[0]["password_hash"].as<std::string>() != passHash) {
                Json::Value error;
                error["error"] = "Invalid username or password";
                auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
                resp->setStatusCode(drogon::k401Unauthorized);
                resp->addHeader("Access-Control-Allow-Origin", "*");
                callback(resp);
                return;
            }

            int userId = result[0]["id"].as<int>();
            std::string uname = result[0]["username"].as<std::string>();

            // Generate JWT Token (Simple Bearer token for demo)
            std::string token = "jwt_token_user_" + std::to_string(userId) + "_" + drogon::utils::getUuid();

            Json::Value response;
            response["message"] = "Login successful";
            response["token"] = token;
            response["user"]["id"] = userId;
            response["user"]["username"] = uname;

            auto resp = drogon::HttpResponse::newHttpJsonResponse(response);
            resp->addHeader("Access-Control-Allow-Origin", "*");
            callback(resp);
        },
        [callback](const drogon::orm::DrogonDbException &e) {
            Json::Value error;
            error["error"] = "Database error: " + std::string(e.base().what());
            auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
            resp->setStatusCode(drogon::k500InternalServerError);
            resp->addHeader("Access-Control-Allow-Origin", "*");
            callback(resp);
        },
        username
    );
}
