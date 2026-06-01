#include "SubtaskController.h"
#include <drogon/orm/DbClient.h>
#include <json/json.h>

void SubtaskController::getSubtasks(const drogon::HttpRequestPtr &req,
                                    std::function<void(const drogon::HttpResponsePtr &)> &&callback,
                                    int64_t id) {
    auto dbClient = drogon::app().getDbClient();
    dbClient->execSqlAsync(
        "SELECT id, task_id, title, is_completed, created_at FROM subtasks WHERE task_id = $1 ORDER BY id ASC",
        [callback](const drogon::orm::Result &result) {
            Json::Value arr(Json::arrayValue);
            for (const auto &row : result) {
                Json::Value item;
                item["id"] = row["id"].as<int64_t>();
                item["task_id"] = row["task_id"].as<int64_t>();
                item["title"] = row["title"].as<std::string>();
                item["is_completed"] = row["is_completed"].as<bool>();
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

void SubtaskController::createSubtask(const drogon::HttpRequestPtr &req,
                                     std::function<void(const drogon::HttpResponsePtr &)> &&callback,
                                     int64_t id) {
    auto jsonPtr = req->getJsonObject();
    if (!jsonPtr || !jsonPtr->isMember("title")) {
        Json::Value error;
        error["error"] = "Field 'title' is required.";
        auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
        resp->setStatusCode(drogon::k400BadRequest);
        resp->addHeader("Access-Control-Allow-Origin", "*");
        callback(resp);
        return;
    }

    std::string title = (*jsonPtr)["title"].asString();

    auto dbClient = drogon::app().getDbClient();
    dbClient->execSqlAsync(
        "INSERT INTO subtasks (task_id, title) VALUES ($1, $2) RETURNING id, task_id, title, is_completed, created_at",
        [callback](const drogon::orm::Result &result) {
            Json::Value response;
            response["message"] = "Subtask created successfully";
            response["data"]["id"] = result[0]["id"].as<int64_t>();
            response["data"]["task_id"] = result[0]["task_id"].as<int64_t>();
            response["data"]["title"] = result[0]["title"].as<std::string>();
            response["data"]["is_completed"] = result[0]["is_completed"].as<bool>();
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
        id, title
    );
}

void SubtaskController::toggleSubtask(const drogon::HttpRequestPtr &req,
                                     std::function<void(const drogon::HttpResponsePtr &)> &&callback,
                                     int64_t id) {
    auto jsonPtr = req->getJsonObject();
    bool isCompleted = (jsonPtr && jsonPtr->isMember("is_completed")) ? (*jsonPtr)["is_completed"].asBool() : true;

    auto dbClient = drogon::app().getDbClient();
    dbClient->execSqlAsync(
        "UPDATE subtasks SET is_completed = $1 WHERE id = $2 RETURNING id, task_id, title, is_completed",
        [callback](const drogon::orm::Result &result) {
            if (result.empty()) {
                Json::Value error;
                error["error"] = "Subtask not found";
                auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
                resp->setStatusCode(drogon::k404NotFound);
                resp->addHeader("Access-Control-Allow-Origin", "*");
                callback(resp);
                return;
            }

            Json::Value response;
            response["message"] = "Subtask updated successfully";
            response["data"]["id"] = result[0]["id"].as<int64_t>();
            response["data"]["is_completed"] = result[0]["is_completed"].as<bool>();

            auto resp = drogon::HttpResponse::newHttpJsonResponse(response);
            resp->addHeader("Access-Control-Allow-Origin", "*");
            callback(resp);
        },
        [callback](const drogon::orm::DrogonDbException &e) {
            Json::Value error;
            error["error"] = "Database update error: " + std::string(e.base().what());
            auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
            resp->setStatusCode(drogon::k500InternalServerError);
            resp->addHeader("Access-Control-Allow-Origin", "*");
            callback(resp);
        },
        isCompleted, id
    );
}

void SubtaskController::deleteSubtask(const drogon::HttpRequestPtr &req,
                                     std::function<void(const drogon::HttpResponsePtr &)> &&callback,
                                     int64_t id) {
    auto dbClient = drogon::app().getDbClient();
    dbClient->execSqlAsync(
        "DELETE FROM subtasks WHERE id = $1 RETURNING id",
        [callback](const drogon::orm::Result &result) {
            if (result.empty()) {
                Json::Value error;
                error["error"] = "Subtask not found";
                auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
                resp->setStatusCode(drogon::k404NotFound);
                resp->addHeader("Access-Control-Allow-Origin", "*");
                callback(resp);
                return;
            }

            Json::Value response;
            response["message"] = "Subtask deleted successfully";

            auto resp = drogon::HttpResponse::newHttpJsonResponse(response);
            resp->addHeader("Access-Control-Allow-Origin", "*");
            callback(resp);
        },
        [callback](const drogon::orm::DrogonDbException &e) {
            Json::Value error;
            error["error"] = "Database delete error: " + std::string(e.base().what());
            auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
            resp->setStatusCode(drogon::k500InternalServerError);
            resp->addHeader("Access-Control-Allow-Origin", "*");
            callback(resp);
        },
        id
    );
}
