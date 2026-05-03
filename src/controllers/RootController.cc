#include "RootController.h"
#include <drogon/HttpResponse.h>

void RootController::getIndex(const drogon::HttpRequestPtr &req,
                              std::function<void(const drogon::HttpResponsePtr &)> &&callback) {
    auto resp = drogon::HttpResponse::newFileResponse("./public/index.html");
    resp->addHeader("Access-Control-Allow-Origin", "*");
    callback(resp);
}
