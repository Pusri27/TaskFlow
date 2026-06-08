#include "CommentController.h"
#include <drogon/orm/DbClient.h>
#include <json/json.h>

void CommentController::getComments(const drogon::HttpRequestPtr &req,
                                    std::function<void(const drogon::HttpResponsePtr &)> &&callback,
                                    int64_t id) {
    auto dbClient = drogon::app().getDbClient();
    dbClient->execSqlAsync(
        "SELECT id, task_id, username, content, created_at FROM comments WHERE task_id = $1 ORDER BY created_at ASC",
        [callback](const drogon::orm::Result &result) {
            Json::Value arr(Json::arrayValue);
            for (const auto &row : result) {
                Json::Value item;
                item["id"] = row["id"].as<int64_t>();
                item["task_id"] = row["task_id"].as<int64_t>();
                item["username"] = row["username"].as<std::string>();
                item["content"] = row["content"].as<std::string>();
                item["created_at"] = row["created_at"].as<std::string>();
                arr.append(item);
            }

            Json::Value response;
            response["status"] = "success";
            response["data"] = arr;

            auto resp = drogon::HttpResponse::newHttpJsonResponse(response);
            resp->addHeader("Access-Control-Allow-Origin", "*");
            callback(resp);
        },
        [callback](const drogon::orm::DrogonDbException &e) {
            Json::Value error;
            error["error"] = "Database query error: " + std::string(e.base().what());
            auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
            resp->setStatusCode(drogon::k500InternalServerError);
            resp->addHeader("Access-Control-Allow-Origin", "*");
            callback(resp);
        },
        id
    );
}

void CommentController::createComment(const drogon::HttpRequestPtr &req,
                                     std::function<void(const drogon::HttpResponsePtr &)> &&callback,
                                     int64_t id) {
    auto jsonPtr = req->getJsonObject();
    if (!jsonPtr || !jsonPtr->isMember("content")) {
        Json::Value error;
        error["error"] = "Field 'content' is required.";
        auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
        resp->setStatusCode(drogon::k400BadRequest);
        resp->addHeader("Access-Control-Allow-Origin", "*");
        callback(resp);
        return;
    }

    std::string content = (*jsonPtr)["content"].asString();
    std::string username = jsonPtr->isMember("username") ? (*jsonPtr)["username"].asString() : "User";

    auto dbClient = drogon::app().getDbClient();
    dbClient->execSqlAsync(
        "INSERT INTO comments (task_id, username, content) VALUES ($1, $2, $3) RETURNING id, task_id, username, content, created_at",
        [callback](const drogon::orm::Result &result) {
            Json::Value response;
            response["message"] = "Comment added successfully";
            response["data"]["id"] = result[0]["id"].as<int64_t>();
            response["data"]["task_id"] = result[0]["task_id"].as<int64_t>();
            response["data"]["username"] = result[0]["username"].as<std::string>();
            response["data"]["content"] = result[0]["content"].as<std::string>();
            response["data"]["created_at"] = result[0]["created_at"].as<std::string>();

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
        id, username, content
    );
}
