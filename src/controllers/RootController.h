#pragma once

#include <drogon/HttpController.h>
#include <functional>

class RootController : public drogon::HttpController<RootController> {
public:
    METHOD_LIST_BEGIN
    ADD_METHOD_TO(RootController::getIndex, "/", drogon::Get);
    ADD_METHOD_TO(RootController::getIndex, "/index.html", drogon::Get);
    METHOD_LIST_END

    void getIndex(const drogon::HttpRequestPtr &req,
                  std::function<void(const drogon::HttpResponsePtr &)> &&callback);
};
