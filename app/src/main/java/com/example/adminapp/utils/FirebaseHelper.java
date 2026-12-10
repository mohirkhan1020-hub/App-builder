package com.example.adminapp.utils;

import com.google.firebase.database.DatabaseReference;
import com.google.firebase.database.FirebaseDatabase;

public class FirebaseHelper {
    public static DatabaseReference getRootRef() {
        return FirebaseDatabase.getInstance().getReference();
    }

    public static DatabaseReference getDeviceRef(String deviceId) {
        return getRootRef().child("devices").child(deviceId);
    }

    public static DatabaseReference getCommandRef(String deviceId) {
        return getRootRef().child("commands").child(deviceId);
    }
}