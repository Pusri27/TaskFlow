#include "TaskController.h"
#include <drogon/orm/DbClient.h>
#include <json/json.h>

void TaskController::getTasks(const drogon::HttpRequestPtr &req,
                             std::function<void(const drogon::HttpResponsePtr &)> &&callback) {
    auto dbClient = drogon::app().getDbClient();
    dbClient->execSqlAsync(
        "SELECT id, title, description, status, priority, created_at FROM tasks ORDER BY created_at DESC",
        [callback](const drogon::orm::Result &result) {
            Json::Value tasksArr(Json::arrayValue);
            for (const auto &row : result) {
                Json::Value item;
                item["id"] = row["id"].as<int>();
                item["title"] = row["title"].as<std::string>();
                item["description"] = row["description"].isNull() ? "" : row["description"].as<std::string>();
                item["status"] = row["status"].as<std::string>();
                item["priority"] = row["priority"].as<std::string>();
                item["created_at"] = row["created_at"].as<std::string>();
                tasksArr.append(item);
            }

            Json::Value response;
            response["status"] = "success";
            response["count"] = (int)tasksArr.size();
            response["data"] = tasksArr;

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
        }
    );
}

void TaskController::createTask(const drogon::HttpRequestPtr &req,
                              std::function<void(const drogon::HttpResponsePtr &)> &&callback) {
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
    std::string description = jsonPtr->isMember("description") ? (*jsonPtr)["description"].asString() : "";
    std::string priority = jsonPtr->isMember("priority") ? (*jsonPtr)["priority"].asString() : "medium";
    std::string status = jsonPtr->isMember("status") ? (*jsonPtr)["status"].asString() : "pending";

    auto dbClient = drogon::app().getDbClient();
    dbClient->execSqlAsync(
        "INSERT INTO tasks (title, description, status, priority) VALUES ($1, $2, $3, $4) RETURNING id, title, description, status, priority, created_at",
        [callback](const drogon::orm::Result &result) {
            Json::Value response;
            response["message"] = "Task created successfully";
            response["data"]["id"] = result[0]["id"].as<int>();
            response["data"]["title"] = result[0]["title"].as<std::string>();
            response["data"]["description"] = result[0]["description"].isNull() ? "" : result[0]["description"].as<std::string>();
            response["data"]["status"] = result[0]["status"].as<std::string>();
            response["data"]["priority"] = result[0]["priority"].as<std::string>();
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
        title, description, status, priority
    );
}

void TaskController::getTaskById(const drogon::HttpRequestPtr &req,
                                std::function<void(const drogon::HttpResponsePtr &)> &&callback,
                                int64_t id) {
    auto dbClient = drogon::app().getDbClient();
    dbClient->execSqlAsync(
        "SELECT id, title, description, status, priority, created_at FROM tasks WHERE id = $1",
        [callback](const drogon::orm::Result &result) {
            if (result.empty()) {
                Json::Value error;
                error["error"] = "Task not found";
                auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
                resp->setStatusCode(drogon::k404NotFound);
                resp->addHeader("Access-Control-Allow-Origin", "*");
                callback(resp);
                return;
            }

            Json::Value item;
            item["id"] = result[0]["id"].as<int64_t>();
            item["title"] = result[0]["title"].as<std::string>();
            item["description"] = result[0]["description"].isNull() ? "" : result[0]["description"].as<std::string>();
            item["status"] = result[0]["status"].as<std::string>();
            item["priority"] = result[0]["priority"].as<std::string>();
            item["created_at"] = result[0]["created_at"].as<std::string>();

            Json::Value response;
            response["status"] = "success";
            response["data"] = item;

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
        static_cast<int>(id)
    );
}

void TaskController::updateTask(const drogon::HttpRequestPtr &req,
                                std::function<void(const drogon::HttpResponsePtr &)> &&callback,
                                int64_t id) {
    auto jsonPtr = req->getJsonObject();
    if (!jsonPtr) {
        Json::Value error;
        error["error"] = "Invalid request payload";
        auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
        resp->setStatusCode(drogon::k400BadRequest);
        resp->addHeader("Access-Control-Allow-Origin", "*");
        callback(resp);
        return;
    }

    std::string title = jsonPtr->isMember("title") ? (*jsonPtr)["title"].asString() : "";
    std::string description = jsonPtr->isMember("description") ? (*jsonPtr)["description"].asString() : "";
    std::string status = jsonPtr->isMember("status") ? (*jsonPtr)["status"].asString() : "pending";
    std::string priority = jsonPtr->isMember("priority") ? (*jsonPtr)["priority"].asString() : "medium";

    auto dbClient = drogon::app().getDbClient();
    dbClient->execSqlAsync(
        "UPDATE tasks SET title = COALESCE(NULLIF($1, ''), title), description = COALESCE(NULLIF($2, ''), description), status = $3, priority = $4 WHERE id = $5 RETURNING id, title, description, status, priority",
        [callback](const drogon::orm::Result &result) {
            if (result.empty()) {
                Json::Value error;
                error["error"] = "Task not found or update failed";
                auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
                resp->setStatusCode(drogon::k404NotFound);
                resp->addHeader("Access-Control-Allow-Origin", "*");
                callback(resp);
                return;
            }

            Json::Value response;
            response["message"] = "Task updated successfully";
            response["data"]["id"] = result[0]["id"].as<int64_t>();
            response["data"]["title"] = result[0]["title"].as<std::string>();
            response["data"]["description"] = result[0]["description"].isNull() ? "" : result[0]["description"].as<std::string>();
            response["data"]["status"] = result[0]["status"].as<std::string>();
            response["data"]["priority"] = result[0]["priority"].as<std::string>();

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
        title, description, status, priority, static_cast<int>(id)
    );
}

void TaskController::deleteTask(const drogon::HttpRequestPtr &req,
                                std::function<void(const drogon::HttpResponsePtr &)> &&callback,
                                int64_t id) {
    auto dbClient = drogon::app().getDbClient();
    dbClient->execSqlAsync(
        "DELETE FROM tasks WHERE id = $1 RETURNING id",
        [callback](const drogon::orm::Result &result) {
            if (result.empty()) {
                Json::Value error;
                error["error"] = "Task not found";
                auto resp = drogon::HttpResponse::newHttpJsonResponse(error);
                resp->setStatusCode(drogon::k404NotFound);
                resp->addHeader("Access-Control-Allow-Origin", "*");
                callback(resp);
                return;
            }

            Json::Value response;
            response["message"] = "Task deleted successfully";
            response["deleted_id"] = result[0]["id"].as<int64_t>();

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
        static_cast<int>(id)
    );
}
